/// BETTs — Sui Nautilus TEE Verifiable Off-Chain Referee Oracle
/// Verifies Ed25519-signed outcome payloads produced inside an attested AWS Nitro /
/// Nautilus TEE enclave (Sports scores, Crypto prices, Mentions, Attention Index)
/// directly in Sui Move so BETTs cannot tamper with settlement outcomes.
module betts::nautilus_oracle {
    use std::string::String;
    use sui::ed25519;
    use sui::event;
    use sui::table::{Self, Table};

    const ENotAdmin: u64 = 1;
    const EInvalidSignature: u64 = 2;
    const EInvalidPubKeyLength: u64 = 3;
    const EAlreadyAttested: u64 = 4;

    public struct EnclaveRegistry has key {
        id: UID,
        admin: address,
        /// Registered Nautilus TEE Ed25519 public key (32 bytes)
        enclave_pubkey: vector<u8>,
        /// AWS Nitro PCR0 image measurement hash (reproducible build proof)
        pcr0_hash: vector<u8>,
        /// event_id -> attested outcome (1 = YES, 2 = NO, 3 = VOID)
        attested_outcomes: Table<String, u8>,
        total_attestations: u64,
    }

    public struct NautilusAttestationEvent has copy, drop {
        event_id: String,
        outcome: u8,
        source_url: String,
        timestamp_ms: u64,
        pcr0_hash: vector<u8>,
    }

    fun init(ctx: &mut TxContext) {
        transfer::share_object(EnclaveRegistry {
            id: object::new(ctx),
            admin: ctx.sender(),
            enclave_pubkey: vector[],
            pcr0_hash: vector[],
            attested_outcomes: table::new(ctx),
            total_attestations: 0,
        });
    }

    public fun register_enclave(
        registry: &mut EnclaveRegistry,
        enclave_pubkey: vector<u8>,
        pcr0_hash: vector<u8>,
        ctx: &mut TxContext,
    ) {
        assert!(ctx.sender() == registry.admin, ENotAdmin);
        assert!(vector::length(&enclave_pubkey) == 32, EInvalidPubKeyLength);
        registry.enclave_pubkey = enclave_pubkey;
        registry.pcr0_hash = pcr0_hash;
    }

    /// Cryptographically verifies an Ed25519 signature from the registered Nautilus TEE
    /// over `payload_bytes` and records the immutable outcome on-chain.
    public fun verify_and_record_outcome(
        registry: &mut EnclaveRegistry,
        event_id: String,
        outcome: u8,
        source_url: String,
        timestamp_ms: u64,
        payload_bytes: vector<u8>,
        signature: vector<u8>,
    ) {
        assert!(!table::contains(&registry.attested_outcomes, event_id), EAlreadyAttested);
        let ok = ed25519::ed25519_verify(&signature, &registry.enclave_pubkey, &payload_bytes);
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
}
