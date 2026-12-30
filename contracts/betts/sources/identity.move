/// BETTs — Permanent One-Time SuiNS Subname Registry (.betts.sui) (Hardened v2)
/// Closes BETTS-13: enforces strict lowercase ASCII `a-z`, `0-9`, and interior `-`
/// so handles are 100% SuiNS-compatible and immune to case/Unicode homoglyph spoofing.
module betts::identity {
    use std::string::{Self, String};
    use sui::event;
    use sui::table::{Self, Table};

    const EHandleTooShort: u64 = 1;
    const EHandleTooLong: u64 = 2;
    const EAlreadyHasHandle: u64 = 3;
    const EHandleAlreadyClaimed: u64 = 4;
    const EInvalidHandleChar: u64 = 5;

    public struct IdentityRegistry has key {
        id: UID,
        /// lowercase ASCII handle -> owner address (prevents reuse forever)
        handle_to_owner: Table<String, address>,
        /// owner address -> permanent handle (prevents changing handle)
        owner_to_handle: Table<address, String>,
        total_claimed: u64,
    }

    public struct HandleClaimedEvent has copy, drop {
        owner: address,
        handle: String,
    }

    fun init(ctx: &mut TxContext) {
        transfer::share_object(IdentityRegistry {
            id: object::new(ctx),
            handle_to_owner: table::new(ctx),
            owner_to_handle: table::new(ctx),
            total_claimed: 0,
        });
    }

    /// Permanently claim a unique lowercase ASCII `.betts.sui` handle prefix (3–20 chars).
    public fun claim_permanent_handle(
        registry: &mut IdentityRegistry,
        handle: String,
        ctx: &mut TxContext,
    ) {
        let bytes = string::as_bytes(&handle);
        let len = vector::length(bytes);
        assert!(len >= 3, EHandleTooShort);
        assert!(len <= 20, EHandleTooLong);

        let mut i = 0;
        while (i < len) {
            let b = *vector::borrow(bytes, i);
            let is_lower = b >= 97 && b <= 122; // a-z
            let is_digit = b >= 48 && b <= 57;  // 0-9
            let is_interior_hyphen = b == 45 && i > 0 && i + 1 < len; // '-' not at start/end
            assert!(is_lower || is_digit || is_interior_hyphen, EInvalidHandleChar);
            i = i + 1;
        };

        let sender = ctx.sender();
        assert!(!table::contains(&registry.owner_to_handle, sender), EAlreadyHasHandle);
        assert!(!table::contains(&registry.handle_to_owner, handle), EHandleAlreadyClaimed);

        table::add(&mut registry.handle_to_owner, handle, sender);
        table::add(&mut registry.owner_to_handle, sender, handle);
        registry.total_claimed = registry.total_claimed + 1;

        event::emit(HandleClaimedEvent {
            owner: sender,
            handle,
        });
    }

    public fun is_available(registry: &IdentityRegistry, handle: String): bool {
        !table::contains(&registry.handle_to_owner, handle)
    }

    #[test_only]
    public fun init_for_testing(ctx: &mut TxContext) {
        init(ctx);
    }
}
