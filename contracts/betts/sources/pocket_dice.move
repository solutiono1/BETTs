/// BETTs — PvP Pocket Dice (0% Fee, 2–10 Players, Commit-Reveal + sui::random)
/// Pure player-vs-player table: equal buy-in locked in shared Move object,
/// hidden picks (2–12) committed via blake2b256(pick || salt), rolled with
/// Sui native randomness, exact or closest pick(s) split 100% of the pot.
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

    const EWrongStage: u64 = 1;
    const ETableFull: u64 = 2;
    const EWrongBuyIn: u64 = 3;
    const EAlreadyJoined: u64 = 4;
    const ENotEnoughPlayers: u64 = 5;
    const EInvalidPick: u64 = 6;
    const ECommitMismatch: u64 = 7;
    const ERevealWindowNotOver: u64 = 8;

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
        let clamped_max = if (max_players < 2) { 2 } else if (max_players > 10) { 10 } else { max_players };
        let tbl = DiceTable<T> {
            id: object::new(ctx),
            creator: ctx.sender(),
            buy_in,
            max_players: clamped_max,
            stage: STAGE_COMMIT,
            reveal_deadline_ms: 0,
            pot: balance::zero<T>(),
            players: vector::empty(),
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

    /// Join table by locking exact equal buy-in + blake2b256(pick_byte || salt).
    public fun commit_pick<T>(
        tbl: &mut DiceTable<T>,
        commitment: vector<u8>,
        payment: Coin<T>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(tbl.stage == STAGE_COMMIT, EWrongStage);
        assert!(vector::length(&tbl.players) < tbl.max_players, ETableFull);
        assert!(coin::value(&payment) == tbl.buy_in, EWrongBuyIn);

        let player = ctx.sender();
        assert!(!table::contains(&tbl.commitments, player), EAlreadyJoined);

        balance::join(&mut tbl.pot, coin::into_balance(payment));
        vector::push_back(&mut tbl.players, player);
        table::add(&mut tbl.commitments, player, commitment);

        // Auto-open reveal stage with 60s timeout once full
        if (vector::length(&tbl.players) == tbl.max_players) {
            tbl.stage = STAGE_REVEAL;
            tbl.reveal_deadline_ms = clock::timestamp_ms(clock) + 60_000;
        };
    }

    /// Creator can lock early once >=2 players committed, starting 60s reveal timer.
    public fun start_reveal<T>(tbl: &mut DiceTable<T>, clock: &Clock) {
        assert!(tbl.stage == STAGE_COMMIT, EWrongStage);
        assert!(vector::length(&tbl.players) >= 2, ENotEnoughPlayers);
        tbl.stage = STAGE_REVEAL;
        tbl.reveal_deadline_ms = clock::timestamp_ms(clock) + 60_000;
    }

    /// Reveal pick (2..12) + salt; verifies hash matches committed digest.
    public fun reveal_pick<T>(
        tbl: &mut DiceTable<T>,
        pick: u8,
        mut salt: vector<u8>,
        ctx: &mut TxContext,
    ) {
        assert!(tbl.stage == STAGE_REVEAL, EWrongStage);
        assert!(pick >= 2 && pick <= 12, EInvalidPick);

        let player = ctx.sender();
        let expected = *table::borrow(&tbl.commitments, player);

        let mut payload = vector::singleton(pick);
        vector::append(&mut payload, salt);
        let computed = hash::blake2b256(&payload);
        assert!(computed == expected, ECommitMismatch);

        if (!table::contains(&tbl.revealed_picks, player)) {
            table::add(&mut tbl.revealed_picks, player, pick);
            tbl.revealed_count = tbl.revealed_count + 1;
        };
    }

    /// Roll 2d6 using Sui native randomness & auto-pay winners (0% fee).
    /// Callable once all players revealed OR after 60s anti-griefing reveal timeout.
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

        // Find minimum distance among players who honestly revealed
        let n = vector::length(&tbl.players);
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

        // Collect winners & split 100% of pot (0% rake)
        let mut winners = vector::empty<address>();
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

        let total_pot = balance::value(&tbl.pot);
        let win_count = vector::length(&winners);
        let payout_each = if (win_count > 0) { total_pot / win_count } else { 0 };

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
