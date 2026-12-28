/// BETTs — Sui Seal Access Control Policy for Threshold-Encrypted Hidden Picks
/// Eliminates early peeking AND reveal-griefing: players encrypt picks/evidence
/// under the room's Seal policy ID; Seal key servers only release decryption shares
/// once `seal_approve` succeeds (i.e., `room.locked == true`).
module betts::seal_policy {
    use std::string::String;
    use sui::event;

    const ENoAccessRoomStillOpen: u64 = 1;
    const EInvalidPolicyId: u64 = 2;
    const ENotHost: u64 = 3;
    const ERoomAlreadyLocked: u64 = 4;

    public struct SealedRoom has key {
        id: UID,
        host: address,
        room_ref: String,
        policy_prefix: vector<u8>,
        locked: bool,
        encrypted_picks_count: u64,
        walrus_ciphertext_blobs: vector<String>,
    }

    public struct SealedPickSubmittedEvent has copy, drop {
        room_id: ID,
        player: address,
        walrus_ciphertext_blob: String,
    }

    public struct SealedRoomLockedEvent has copy, drop {
        room_id: ID,
        total_picks: u64,
    }

    public fun create_sealed_room(
        room_ref: String,
        policy_prefix: vector<u8>,
        ctx: &mut TxContext,
    ) {
        transfer::share_object(SealedRoom {
            id: object::new(ctx),
            host: ctx.sender(),
            room_ref,
            policy_prefix,
            locked: false,
            encrypted_picks_count: 0,
            walrus_ciphertext_blobs: vector[],
        });
    }

    public fun submit_encrypted_pick(
        room: &mut SealedRoom,
        walrus_ciphertext_blob: String,
        ctx: &mut TxContext,
    ) {
        assert!(!room.locked, ERoomAlreadyLocked);
        vector::push_back(&mut room.walrus_ciphertext_blobs, walrus_ciphertext_blob);
        room.encrypted_picks_count = room.encrypted_picks_count + 1;
        event::emit(SealedPickSubmittedEvent {
            room_id: object::id(room),
            player: ctx.sender(),
            walrus_ciphertext_blob,
        });
    }

    public fun lock_room_for_decryption(
        room: &mut SealedRoom,
        ctx: &mut TxContext,
    ) {
        assert!(ctx.sender() == room.host, ENotHost);
        assert!(!room.locked, ERoomAlreadyLocked);
        room.locked = true;
        event::emit(SealedRoomLockedEvent {
            room_id: object::id(room),
            total_picks: room.encrypted_picks_count,
        });
    }

    /// Official Sui Seal policy entry point evaluated by Seal Key Servers via dry-run.
    /// Aborts unless the room is locked AND the requested identity starts with `policy_prefix`.
    entry fun seal_approve(id: vector<u8>, room: &SealedRoom) {
        assert!(room.locked, ENoAccessRoomStillOpen);
        assert!(is_prefix(&room.policy_prefix, &id), EInvalidPolicyId);
    }

    fun is_prefix(prefix: &vector<u8>, data: &vector<u8>): bool {
        let plen = vector::length(prefix);
        if (vector::length(data) < plen) {
            return false
        };
        let mut i = 0;
        while (i < plen) {
            if (*vector::borrow(prefix, i) != *vector::borrow(data, i)) {
                return false
            };
            i = i + 1;
        };
        true
    }
}
