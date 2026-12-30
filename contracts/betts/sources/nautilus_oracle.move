/// BETTs — Sui Nautilus TEE Verifiable Off-Chain Referee Oracle (Hardened v2)
/// Reconstructs the canonical domain-separated BCS payload ON-CHAIN from function
/// arguments before verifying the Ed25519 enclave signature (closes BETTS-01 & BETTS-14).
module betts::nautilus_oracle {
    use std::string::String;
    use sui::bcs;
    use sui::ed25519;
    use sui::event;
    use sui::table::{Self, Table};

    const INTENT_OUTCOME_V1: u8 = 1;

    const EInvalidSignature: u64 = 2;
    const EInvalidPubKeyLength: u64 = 3;
    const EAlreadyAttested: u64 = 4;
    const EEnclaveNotRegistered: u64 = 5;
    const EInvalidOutcome: u64 = 6;
    const EInvalidPcr0Length: u64 = 7;

    /// Transferable capability for enclave key & PCR0 management (multisig / governance ready).
    public struct OracleAdminCap has key, store {
        id: UID,
    }

    public struct EnclaveRegistry has key {
        id: UID,
        /// Registered Nautilus TEE Ed25519 public key (exact 32 bytes)
        enclave_pubkey: vector<u8>,
        /// AWS Nitro PCR0 image measurement hash (32 or 48 bytes)
        pcr0_hash: vector<u8>,
        /// event_id -> attested outcome (1 = YES, 2 = NO, 3 = VOID)
        attested_outcomes: Table<String, u8>,
        total_attestations: u64,
    }

    /// Canonical domain-separated BCS struct reconstructed on-chain to prevent
    /// unbound-payload forgery and cross-registry / cross-event replay.
    public struct OutcomeAttestationPayload has drop {
        intent: u8,
        registry_id: ID,
        event_id: String,
        outcome: u8,
        source_url: String,
        timestamp_ms: u64,
    }

    public struct NautilusAttestationEvent has copy, drop {
        event_id: String,
        outcome: u8,
        source_url: String,
        timestamp_ms: u64,
        pcr0_hash: vector<u8>,
    }

    fun init(ctx: &mut TxContext) {
        transfer::transfer(
            OracleAdminCap { id: object::new(ctx) },
            ctx.sender(),
        );
        transfer::share_object(EnclaveRegistry {
            id: object::new(ctx),
            enclave_pubkey: vector[],
            pcr0_hash: vector[],
            attested_outcomes: table::new(ctx),
            total_attestations: 0,
        });
    }

    public fun register_enclave(
        _cap: &OracleAdminCap,
        registry: &mut EnclaveRegistry,
        enclave_pubkey: vector<u8>,
        pcr0_hash: vector<u8>,
    ) {
        assert!(vector::length(&enclave_pubkey) == 32, EInvalidPubKeyLength);
        let pcr_len = vector::length(&pcr0_hash);
        assert!(pcr_len == 32 || pcr_len == 48, EInvalidPcr0Length);
        registry.enclave_pubkey = enclave_pubkey;
        registry.pcr0_hash = pcr0_hash;
    }

    /// Reconstructs the canonical BCS payload on-chain from the verified arguments
    /// and validates the Ed25519 signature against the registered Nautilus TEE pubkey.
    public fun verify_and_record_outcome(
        registry: &mut EnclaveRegistry,
        event_id: String,
        outcome: u8,
        source_url: String,
        timestamp_ms: u64,
        signature: vector<u8>,
    ) {
        assert!(vector::length(&registry.enclave_pubkey) == 32, EEnclaveNotRegistered);
        assert!(outcome >= 1 && outcome <= 3, EInvalidOutcome);
        assert!(!table::contains(&registry.attested_outcomes, event_id), EAlreadyAttested);

        let payload = OutcomeAttestationPayload {
            intent: INTENT_OUTCOME_V1,
            registry_id: object::id(registry),
            event_id,
            outcome,
            source_url,
            timestamp_ms,
        };
        let canonical_bytes = bcs::to_bytes(&payload);
        let ok = ed25519::ed25519_verify(&signature, &registry.enclave_pubkey, &canonical_bytes);
        assert!(ok, EInvalidSignature);

        table::add(&mut registry.attested_outcomes, event_id, outcome);
        registry.total_attestations = registry.total_attestations + 1;

        event::emit(NautilusAttestationEvent {
            event_id,
            outcome,
            source_url,
            timestamp_ms,
            pcr0_hash: registry.pcr0_hash,
        });
    }

    public fun get_attested_outcome(registry: &EnclaveRegistry, event_id: String): u8 {
        *table::borrow(&registry.attested_outcomes, event_id)
    }

    #[test_only]
    public fun init_for_testing(ctx: &mut TxContext) {
        init(ctx);
    }
}
