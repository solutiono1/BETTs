/// BETTs — Yeti Pong (bro.fun-inspired 1v1 PvP Beer Pong on Sui, No House)
/// Two players lock equal stakes into a shared PongMatch<T> object.
/// sui::random places 3 hidden Death Cups + 1 Shield Cup across a 10-cup rack.
/// Players alternate shots (10s turn clock): safe cups stack combo points
/// (100 -> 150 -> 250 -> 400); Death Cups burn 35% points unless Shield absorbs.
/// First to 900 pts (or highest score when safe cups clear) wins pot minus 1% rake.
module betts::yeti_pong {
    use sui::balance::{Self, Balance};
    use sui::clock::{Self, Clock};
    use sui::coin::{Self, Coin};
    use sui::event;
    use sui::random::{Self, Random};

    const STAGE_OPEN: u8 = 0;
    const STAGE_LIVE: u8 = 1;
    const STAGE_SETTLED: u8 = 2;

    const CUP_SAFE: u8 = 0;
    const CUP_DEATH: u8 = 1;
    const CUP_SHIELD: u8 = 2;

    const TARGET_SCORE: u64 = 900;
    const TURN_TIMEOUT_MS: u64 = 10_000;
    const RAKE_BPS: u64 = 100; // 1.00%

    const EWrongStage: u64 = 1;
    const EWrongBuyIn: u64 = 2;
    const ECannotJoinOwnMatch: u64 = 3;
    const ENotYourTurn: u64 = 4;
    const EInvalidCup: u64 = 5;
    const ECupAlreadyShot: u64 = 6;
    const ETurnNotExpired: u64 = 7;

    public struct PongMatch<phantom T> has key {
        id: UID,
        player_a: address,
        player_b: address,
        buy_in: u64,
        treasury: address,
        stage: u8,
        pot: Balance<T>,
        /// 10 cups: 0=safe, 1=death, 2=shield (generated via sui::random)
        cups: vector<u8>,
        revealed: vector<bool>,
        safe_remaining: u8,
        /// 0 = player_a turn, 1 = player_b turn
        turn: u8,
        turn_deadline_ms: u64,
        score_a: u64,
        score_b: u64,
        streak_a: u64,
        streak_b: u64,
        shield_a: bool,
        shield_b: bool,
        winner: address,
    }

    public struct PongMatchCreatedEvent has copy, drop {
        match_id: ID,
        player_a: address,
        buy_in: u64,
    }

    public struct PongShotEvent has copy, drop {
        match_id: ID,
        shooter: address,
        cup_index: u8,
        cup_type: u8,
        score_a: u64,
        score_b: u64,
    }

    public struct PongSettledEvent has copy, drop {
        match_id: ID,
        winner: address,
        total_pot: u64,
        rake_collected: u64,
        net_payout: u64,
    }

    public fun create_match<T>(
        payment: Coin<T>,
        treasury: address,
        ctx: &mut TxContext,
    ) {
        let buy_in = coin::value(&payment);
        let m = PongMatch<T> {
            id: object::new(ctx),
            player_a: ctx.sender(),
            player_b: @0x0,
            buy_in,
            treasury,
            stage: STAGE_OPEN,
            pot: coin::into_balance(payment),
            cups: vector[],
            revealed: vector[],
            safe_remaining: 7, // 6 safe + 1 shield
            turn: 0,
            turn_deadline_ms: 0,
            score_a: 0,
            score_b: 0,
            streak_a: 0,
            streak_b: 0,
            shield_a: false,
            shield_b: false,
            winner: @0x0,
        };

        event::emit(PongMatchCreatedEvent {
            match_id: object::id(&m),
            player_a: m.player_a,
            buy_in,
        });

        transfer::share_object(m);
    }

    /// Player B locks equal buy-in; sui::random deals 3 Death Cups + 1 Shield Cup across 10 cups.
    entry fun join_and_rack<T>(
        m: &mut PongMatch<T>,
        payment: Coin<T>,
        rnd: &Random,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(m.stage == STAGE_OPEN, EWrongStage);
        assert!(ctx.sender() != m.player_a, ECannotJoinOwnMatch);
        assert!(coin::value(&payment) == m.buy_in, EWrongBuyIn);

        m.player_b = ctx.sender();
        balance::join(&mut m.pot, coin::into_balance(payment));

        // Build base 10-cup rack: 3 death, 1 shield, 6 safe
        let mut rack = vector[
            CUP_DEATH, CUP_DEATH, CUP_DEATH,
            CUP_SHIELD,
            CUP_SAFE, CUP_SAFE, CUP_SAFE, CUP_SAFE, CUP_SAFE, CUP_SAFE
        ];
        let mut gen = random::new_generator(rnd, ctx);
        random::shuffle(&mut gen, &mut rack);

        m.cups = rack;
        m.revealed = vector[false, false, false, false, false, false, false, false, false, false];
        m.stage = STAGE_LIVE;
        m.turn = 0;
        m.turn_deadline_ms = clock::timestamp_ms(clock) + TURN_TIMEOUT_MS;
    }

    /// Active player shoots at cup_index (0..9).
    public fun shoot_cup<T>(
        m: &mut PongMatch<T>,
        cup_index: u8,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(m.stage == STAGE_LIVE, EWrongStage);
        assert!(cup_index < 10, EInvalidCup);

        let sender = ctx.sender();
        let is_a = m.turn == 0;
        if (is_a) {
            assert!(sender == m.player_a, ENotYourTurn);
        } else {
            assert!(sender == m.player_b, ENotYourTurn);
        };

        let idx = cup_index as u64;
        assert!(!*vector::borrow(&m.revealed, idx), ECupAlreadyShot);
        *vector::borrow_mut(&mut m.revealed, idx) = true;

        let cup_type = *vector::borrow(&m.cups, idx);
        if (cup_type == CUP_DEATH) {
            if (is_a) {
                if (m.shield_a) {
                    m.shield_a = false;
                } else {
                    m.streak_a = 0;
                    m.score_a = (m.score_a * 65) / 100;
                };
            } else {
                if (m.shield_b) {
                    m.shield_b = false;
                } else {
                    m.streak_b = 0;
                    m.score_b = (m.score_b * 65) / 100;
                };
            };
        } else {
            m.safe_remaining = m.safe_remaining - 1;
            if (is_a) {
                if (cup_type == CUP_SHIELD) { m.shield_a = true; };
                m.streak_a = m.streak_a + 1;
                m.score_a = m.score_a + streak_points(m.streak_a);
            } else {
                if (cup_type == CUP_SHIELD) { m.shield_b = true; };
                m.streak_b = m.streak_b + 1;
                m.score_b = m.score_b + streak_points(m.streak_b);
            };
        };

        event::emit(PongShotEvent {
            match_id: object::id(m),
            shooter: sender,
            cup_index,
            cup_type,
            score_a: m.score_a,
            score_b: m.score_b,
        });

        // Check win conditions
        let pa = m.player_a;
        let pb = m.player_b;
        if (m.score_a >= TARGET_SCORE) {
            settle_winner(m, pa, ctx);
        } else if (m.score_b >= TARGET_SCORE) {
            settle_winner(m, pb, ctx);
        } else if (m.safe_remaining == 0) {
            let win_addr = if (m.score_a >= m.score_b) { pa } else { pb };
            settle_winner(m, win_addr, ctx);
        } else {
            m.turn = if (is_a) { 1 } else { 0 };
            m.turn_deadline_ms = clock::timestamp_ms(clock) + TURN_TIMEOUT_MS;
        };
    }

    /// Anti-stalling: if active player lets the 10s clock expire, opponent claims victory.
    public fun claim_timeout_win<T>(
        m: &mut PongMatch<T>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(m.stage == STAGE_LIVE, EWrongStage);
        assert!(clock::timestamp_ms(clock) > m.turn_deadline_ms, ETurnNotExpired);
        let winner = if (m.turn == 0) { m.player_b } else { m.player_a };
        settle_winner(m, winner, ctx);
    }

    fun streak_points(streak: u64): u64 {
        if (streak == 1) { 100 }
        else if (streak == 2) { 150 }
        else if (streak == 3) { 250 }
        else { 400 }
    }

    fun settle_winner<T>(m: &mut PongMatch<T>, winner: address, ctx: &mut TxContext) {
        let total_pot = balance::value(&m.pot);
        let rake = (total_pot * RAKE_BPS) / 10_000;
        let net_payout = total_pot - rake;

        if (rake > 0) {
            let fee_coin = coin::from_balance(balance::split(&mut m.pot, rake), ctx);
            transfer::public_transfer(fee_coin, m.treasury);
        };
        let win_coin = coin::from_balance(balance::withdraw_all(&mut m.pot), ctx);
        transfer::public_transfer(win_coin, winner);

        m.winner = winner;
        m.stage = STAGE_SETTLED;

        event::emit(PongSettledEvent {
            match_id: object::id(m),
            winner,
            total_pot,
            rake_collected: rake,
            net_payout,
        });
    }
}
