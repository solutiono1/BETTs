/// BETTs — Sui Seal Access Control Policy for Threshold-Encrypted Hidden Picks (Hardened v2)
/// Closes BETTS-02 (cross-room policy_prefix bypass) and BETTS-10 (250 KB vector DoS):
/// - Seal namespace is bound strictly to `object::uid_to_bytes(&room.id)` (unforgeable).
/// - Encrypted picks stored in `Table<address, String>` (1 per player, dynamic fields).
/// - Includes `lock_deadline_ms` fallback so participants can unlock if host disappears.
module betts::seal_policy {
    use std::string::{Self, String};
    use sui::clock::{Self, Clock};
    use sui::event;
    use sui::table::{Self, Table};

    const MAX_BLOB_ID_LEN: u64 = 128;

    const ENoAccessRoomStillOpen: u64 = 1;
    const EInvalidPolicyId: u64 = 2;
    const ENotAuthorizedToLock: u64 = 3;
    const ERoomAlreadyLocked: u64 = 4;
    const EAlreadySubmitted: u64 = 5;
    const EBlobIdTooLong: u64 = 6;

    public struct SealedRoom has key {
        id: UID,
        host: address,
        room_ref: String,
        lock_deadline_ms: u64,
        locked: bool,
        encrypted_picks_count: u64,
        /// player -> Walrus ciphertext blob ID (stored as dynamic fields; avoids 250KB DoS)
        walrus_ciphertext_blobs: Table<address, String>,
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
        lock_deadline_ms: u64,
        ctx: &mut TxContext,
    ) {
        transfer::share_object(SealedRoom {
            id: object::new(ctx),
            host: ctx.sender(),
            room_ref,
            lock_deadline_ms,
            locked: false,
            encrypted_picks_count: 0,
            walrus_ciphertext_blobs: table::new(ctx),
        });
    }

    public fun submit_encrypted_pick(
        room: &mut SealedRoom,
        walrus_ciphertext_blob: String,
        ctx: &mut TxContext,
    ) {
        assert!(!room.locked, ERoomAlreadyLocked);
        assert!(string::length(&walrus_ciphertext_blob) <= MAX_BLOB_ID_LEN, EBlobIdTooLong);

        let player = ctx.sender();
        assert!(!table::contains(&room.walrus_ciphertext_blobs, player), EAlreadySubmitted);

        table::add(&mut room.walrus_ciphertext_blobs, player, walrus_ciphertext_blob);
        room.encrypted_picks_count = room.encrypted_picks_count + 1;

        event::emit(SealedPickSubmittedEvent {
            room_id: object::id(room),
            player,
            walrus_ciphertext_blob,
        });
    }

    /// Host can lock anytime; after `lock_deadline_ms`, any participant can lock to prevent host griefing.
    public fun lock_room_for_decryption(
        room: &mut SealedRoom,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(!room.locked, ERoomAlreadyLocked);
        let sender = ctx.sender();
        let deadline_passed = clock::timestamp_ms(clock) >= room.lock_deadline_ms;
        assert!(
            sender == room.host || (deadline_passed && table::contains(&room.walrus_ciphertext_blobs, sender)),
            ENotAuthorizedToLock
        );

        room.locked = true;
        event::emit(SealedRoomLockedEvent {
            room_id: object::id(room),
            total_picks: room.encrypted_picks_count,
        });
    }

    /// Official Sui Seal policy entry point evaluated by Seal Key Servers via dry-run.
    /// Namespace is bound strictly to this room's unique UID bytes — impossible to forge from another room.
    entry fun seal_approve(id: vector<u8>, room: &SealedRoom) {
        assert!(room.locked, ENoAccessRoomStillOpen);
        let namespace = object::uid_to_bytes(&room.id);
        assert!(is_prefix(&namespace, &id), EInvalidPolicyId);
    }

    fun is_prefix(prefix: &vector<u8>, data: &vector<u8>): bool {
        let plen = vector::length(prefix);
        if (plen == 0 || vector::length(data) < plen) {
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
