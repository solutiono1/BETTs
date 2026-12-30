/// BETTs — PvP Pocket Dice (0% Fee, 2–10 Players, Hardened v2)
/// Closes BETTS-07 (0-reveal refund & cancel_table), BETTS-08 (creator auth on start_reveal),
/// and BETTS-15 (buy_in > 0, 32-byte commitment, reveal_deadline_ms, duplicate-reveal guards).
module betts::pocket_dice {
    use sui::balance::{Self, Balance};
    use sui::clock::{Self, Clock};
    use sui::coin::{Self, Coin};
    use sui::event;
    use sui::hash;
    use sui::random::{Self, Random};
    use sui::table::{Self, Table};

    const STAGE_COMMIT: u8 = 0;
    const STAGE_REVEAL: u8 = 1;
    const STAGE_SETTLED: u8 = 2;
    const STAGE_CANCELLED: u8 = 3;

    const EWrongStage: u64 = 1;
    const ETableFull: u64 = 2;
    const EWrongBuyIn: u64 = 3;
    const EAlreadyJoined: u64 = 4;
    const ENotEnoughPlayers: u64 = 5;
    const EInvalidPick: u64 = 6;
    const ECommitMismatch: u64 = 7;
    const ERevealWindowNotOver: u64 = 8;
    const ENotCreator: u64 = 9;
    const EZeroBuyIn: u64 = 10;
    const EInvalidCommitLength: u64 = 11;
    const ENotParticipant: u64 = 12;
    const EAlreadyRevealed: u64 = 13;
    const ERevealWindowExpired: u64 = 14;

    public struct DiceTable<phantom T> has key {
        id: UID,
        creator: address,
        buy_in: u64,
        max_players: u64,
        stage: u8,
        reveal_deadline_ms: u64,
        pot: Balance<T>,
        players: vector<address>,
        commitments: Table<address, vector<u8>>,
        revealed_picks: Table<address, u8>,
        revealed_count: u64,
        die1: u8,
        die2: u8,
        roll_sum: u8,
    }

    public struct DiceTableCreatedEvent has copy, drop {
        table_id: ID,
        creator: address,
        buy_in: u64,
        max_players: u64,
    }

    public struct DiceSettledEvent has copy, drop {
        table_id: ID,
        die1: u8,
        die2: u8,
        roll_sum: u8,
        total_pot: u64,
        winner_count: u64,
        payout_each: u64,
    }

    public fun create_table<T>(
        buy_in: u64,
        max_players: u64,
        ctx: &mut TxContext,
    ) {
        assert!(buy_in > 0, EZeroBuyIn);
        let clamped_max = if (max_players < 2) { 2 } else if (max_players > 10) { 10 } else { max_players };
        let tbl = DiceTable<T> {
            id: object::new(ctx),
            creator: ctx.sender(),
            buy_in,
            max_players: clamped_max,
            stage: STAGE_COMMIT,
            reveal_deadline_ms: 0,
            pot: balance::zero<T>(),
            players: vector[],
            commitments: table::new(ctx),
            revealed_picks: table::new(ctx),
            revealed_count: 0,
            die1: 0,
            die2: 0,
            roll_sum: 0,
        };

        event::emit(DiceTableCreatedEvent {
            table_id: object::id(&tbl),
            creator: tbl.creator,
            buy_in,
            max_players: clamped_max,
        });

        transfer::share_object(tbl);
    }

    /// Join table by locking exact equal buy-in + 32-byte blake2b256(pick_byte || salt).
    public fun commit_pick<T>(
        tbl: &mut DiceTable<T>,
        commitment: vector<u8>,
        payment: Coin<T>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(tbl.stage == STAGE_COMMIT, EWrongStage);
        assert!(vector::length(&commitment) == 32, EInvalidCommitLength);
        assert!(vector::length(&tbl.players) < tbl.max_players, ETableFull);
        assert!(coin::value(&payment) == tbl.buy_in, EWrongBuyIn);

        let player = ctx.sender();
        assert!(!table::contains(&tbl.commitments, player), EAlreadyJoined);

        balance::join(&mut tbl.pot, coin::into_balance(payment));
        vector::push_back(&mut tbl.players, player);
        table::add(&mut tbl.commitments, player, commitment);

        if (vector::length(&tbl.players) == tbl.max_players) {
            tbl.stage = STAGE_REVEAL;
            tbl.reveal_deadline_ms = clock::timestamp_ms(clock) + 60_000;
        };
    }

    /// Creator can cancel an unfilled table during STAGE_COMMIT and refund 100% of stakes (Closes BETTS-07).
    public fun cancel_table<T>(
        tbl: &mut DiceTable<T>,
        ctx: &mut TxContext,
    ) {
        assert!(tbl.stage == STAGE_COMMIT, EWrongStage);
        assert!(ctx.sender() == tbl.creator, ENotCreator);
        tbl.stage = STAGE_CANCELLED;

        let n = vector::length(&tbl.players);
        let mut i = 0;
        while (i < n) {
            let p = *vector::borrow(&tbl.players, i);
            let refund = if (i == n - 1) {
                balance::withdraw_all(&mut tbl.pot)
            } else {
                balance::split(&mut tbl.pot, tbl.buy_in)
            };
            transfer::public_transfer(coin::from_balance(refund, ctx), p);
            i = i + 1;
        };
    }

    /// Creator locks early once >=2 players committed, starting 60s reveal timer (Closes BETTS-08).
    public fun start_reveal<T>(tbl: &mut DiceTable<T>, clock: &Clock, ctx: &TxContext) {
        assert!(tbl.stage == STAGE_COMMIT, EWrongStage);
        assert!(ctx.sender() == tbl.creator, ENotCreator);
        assert!(vector::length(&tbl.players) >= 2, ENotEnoughPlayers);
        tbl.stage = STAGE_REVEAL;
        tbl.reveal_deadline_ms = clock::timestamp_ms(clock) + 60_000;
    }

    /// Reveal pick (2..12) + salt before deadline; verifies hash matches committed digest.
    public fun reveal_pick<T>(
        tbl: &mut DiceTable<T>,
        pick: u8,
        salt: vector<u8>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(tbl.stage == STAGE_REVEAL, EWrongStage);
        assert!(clock::timestamp_ms(clock) <= tbl.reveal_deadline_ms, ERevealWindowExpired);
        assert!(pick >= 2 && pick <= 12, EInvalidPick);

        let player = ctx.sender();
        assert!(table::contains(&tbl.commitments, player), ENotParticipant);
        assert!(!table::contains(&tbl.revealed_picks, player), EAlreadyRevealed);
        let expected = *table::borrow(&tbl.commitments, player);

        let mut payload = vector[pick];
        vector::append(&mut payload, salt);
        let computed = hash::blake2b256(&payload);
        assert!(computed == expected, ECommitMismatch);

        table::add(&mut tbl.revealed_picks, player, pick);
        tbl.revealed_count = tbl.revealed_count + 1;
    }

    /// Roll 2d6 using Sui native randomness & auto-pay winners (0% fee).
    /// Refunds all players 100% if 0 players revealed after timeout (Closes BETTS-07).
    entry fun roll_and_settle<T>(
        tbl: &mut DiceTable<T>,
        rnd: &Random,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(tbl.stage == STAGE_REVEAL, EWrongStage);
        let all_revealed = tbl.revealed_count == vector::length(&tbl.players);
        if (!all_revealed) {
            assert!(clock::timestamp_ms(clock) >= tbl.reveal_deadline_ms, ERevealWindowNotOver);
        };

        let mut gen = random::new_generator(rnd, ctx);
        let d1 = random::generate_u8_in_range(&mut gen, 1, 6);
        let d2 = random::generate_u8_in_range(&mut gen, 1, 6);
        let sum = d1 + d2;
        tbl.die1 = d1;
        tbl.die2 = d2;
        tbl.roll_sum = sum;
        tbl.stage = STAGE_SETTLED;

        let n = vector::length(&tbl.players);
        let total_pot = balance::value(&tbl.pot);

        // If nobody revealed before timeout, refund every player 100% (prevents permanent lockup)
        if (tbl.revealed_count == 0) {
            let mut p_idx = 0;
            while (p_idx < n) {
                let p = *vector::borrow(&tbl.players, p_idx);
                let refund = if (p_idx == n - 1) {
                    balance::withdraw_all(&mut tbl.pot)
                } else {
                    balance::split(&mut tbl.pot, tbl.buy_in)
                };
                transfer::public_transfer(coin::from_balance(refund, ctx), p);
                p_idx = p_idx + 1;
            };
            event::emit(DiceSettledEvent {
                table_id: object::id(tbl),
                die1: d1,
                die2: d2,
                roll_sum: sum,
                total_pot,
                winner_count: 0,
                payout_each: tbl.buy_in,
            });
            return
        };

        let mut min_diff: u8 = 255;
        let mut i = 0;
        while (i < n) {
            let p = *vector::borrow(&tbl.players, i);
            if (table::contains(&tbl.revealed_picks, p)) {
                let pick = *table::borrow(&tbl.revealed_picks, p);
                let diff = if (pick >= sum) { pick - sum } else { sum - pick };
                if (diff < min_diff) { min_diff = diff; };
            };
            i = i + 1;
        };

        let mut winners = vector<address>[];
        i = 0;
        while (i < n) {
            let p = *vector::borrow(&tbl.players, i);
            if (table::contains(&tbl.revealed_picks, p)) {
                let pick = *table::borrow(&tbl.revealed_picks, p);
                let diff = if (pick >= sum) { pick - sum } else { sum - pick };
                if (diff == min_diff) {
                    vector::push_back(&mut winners, p);
                };
            };
            i = i + 1;
        };

        let win_count = vector::length(&winners);
        let payout_each = total_pot / win_count;

        let mut w = 0;
        while (w < win_count) {
            let winner = *vector::borrow(&winners, w);
            let share = if (w == win_count - 1) {
                balance::withdraw_all(&mut tbl.pot)
            } else {
                balance::split(&mut tbl.pot, payout_each)
            };
            transfer::public_transfer(coin::from_balance(share, ctx), winner);
            w = w + 1;
        };

        event::emit(DiceSettledEvent {
            table_id: object::id(tbl),
            die1: d1,
            die2: d2,
            roll_sum: sum,
            total_pot,
            winner_count: win_count,
            payout_each,
        });
    }
}
