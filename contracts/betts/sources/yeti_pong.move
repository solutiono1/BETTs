/// BETTs — Yeti Pong (1v1 PvP Beer Pong, Hardened v2)
/// Closes BETTS-03 (plaintext cup layout), BETTS-09 (caller treasury + unjoined lockup),
/// BETTS-11 (u128 rake overflow), BETTS-15 (turn_deadline & buy_in > 0), BETTS-18 (tie split).
/// Cup types are NEVER stored in plaintext on-chain; each shot draws dynamically from
/// remaining counts using `sui::random` inside non-public `entry fun shoot_cup`.
module betts::yeti_pong {
    use sui::balance::{Self, Balance};
    use sui::clock::{Self, Clock};
    use sui::coin::{Self, Coin};
    use sui::event;
    use sui::random::{Self, Random};

    const STAGE_OPEN: u8 = 0;
    const STAGE_LIVE: u8 = 1;
    const STAGE_SETTLED: u8 = 2;
    const STAGE_CANCELLED: u8 = 3;

    const CUP_UNREVEALED: u8 = 0;
    const CUP_SAFE: u8 = 1;
    const CUP_SHIELD: u8 = 2;
    const CUP_DEATH: u8 = 3;

    const TOTAL_CUPS: u8 = 10;
    const INITIAL_SAFE: u8 = 6;
    const INITIAL_SHIELD: u8 = 1;
    const INITIAL_DEATH: u8 = 3;

    const TARGET_SCORE: u64 = 900;
    const TURN_CLOCK_MS: u64 = 10_000;
    const RAKE_BPS: u64 = 100; // 1.0% protocol fee

    const EWrongStage: u64 = 1;
    const EWrongStake: u64 = 2;
    const ENotYourTurn: u64 = 3;
    const EInvalidCup: u64 = 4;
    const ECupAlreadyShot: u64 = 5;
    const ETurnNotExpired: u64 = 6;
    const ECannotPlaySelf: u64 = 7;
    const ETurnExpired: u64 = 8;
    const EZeroBuyIn: u64 = 9;
    const ENotCreator: u64 = 10;

    public struct PongAdminCap has key, store {
        id: UID,
    }

    public struct PongConfig has key {
        id: UID,
        treasury: address,
    }

    public struct PongMatch<phantom T> has key {
        id: UID,
        player_a: address,
        player_b: address,
        buy_in: u64,
        stage: u8,
        pot: Balance<T>,
        /// Only stores already-revealed cup outcomes (0 = unrevealed); unrevealed cups are NOT stored on-chain
        revealed_cups: vector<u8>,
        safe_remaining: u8,
        shield_remaining: u8,
        death_remaining: u8,
        turn: u8, // 0 = player_a, 1 = player_b
        turn_deadline_ms: u64,
        score_a: u64,
        score_b: u64,
        streak_a: u64,
        streak_b: u64,
        shield_a: bool,
        shield_b: bool,
        winner: address,
    }

    public struct PongCreatedEvent has copy, drop {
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
        payout: u64,
        rake: u64,
        tied: bool,
    }

    fun init(ctx: &mut TxContext) {
        transfer::transfer(
            PongAdminCap { id: object::new(ctx) },
            ctx.sender(),
        );
        transfer::share_object(PongConfig {
            id: object::new(ctx),
            treasury: ctx.sender(),
        });
    }

    public fun set_treasury(_cap: &PongAdminCap, config: &mut PongConfig, new_treasury: address) {
        config.treasury = new_treasury;
    }

    /// Player A opens a 1v1 Yeti Pong match and locks equal stake.
    public fun create_match<T>(
        payment: Coin<T>,
        ctx: &mut TxContext,
    ) {
        let buy_in = coin::value(&payment);
        assert!(buy_in > 0, EZeroBuyIn);
        let player_a = ctx.sender();

        let mut revealed_cups = vector[];
        let mut i = 0;
        while (i < TOTAL_CUPS) {
            vector::push_back(&mut revealed_cups, CUP_UNREVEALED);
            i = i + 1;
        };

        let m = PongMatch<T> {
            id: object::new(ctx),
            player_a,
            player_b: @0x0,
            buy_in,
            stage: STAGE_OPEN,
            pot: coin::into_balance(payment),
            revealed_cups,
            safe_remaining: INITIAL_SAFE,
            shield_remaining: INITIAL_SHIELD,
            death_remaining: INITIAL_DEATH,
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

        event::emit(PongCreatedEvent {
            match_id: object::id(&m),
            player_a,
            buy_in,
        });
        transfer::share_object(m);
    }

    /// Player A can cancel an unjoined match and reclaim 100% of buy-in (0% fee).
    public fun cancel_match<T>(
        m: &mut PongMatch<T>,
        ctx: &mut TxContext,
    ) {
        assert!(m.stage == STAGE_OPEN, EWrongStage);
        assert!(ctx.sender() == m.player_a, ENotCreator);
        m.stage = STAGE_CANCELLED;
        let refund = balance::withdraw_all(&mut m.pot);
        transfer::public_transfer(coin::from_balance(refund, ctx), m.player_a);
    }

    /// Player B joins with matching stake and starts the live match.
    public fun join_match<T>(
        m: &mut PongMatch<T>,
        payment: Coin<T>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(m.stage == STAGE_OPEN, EWrongStage);
        let player_b = ctx.sender();
        assert!(player_b != m.player_a, ECannotPlaySelf);
        assert!(coin::value(&payment) == m.buy_in, EWrongStake);

        balance::join(&mut m.pot, coin::into_balance(payment));
        m.player_b = player_b;
        m.stage = STAGE_LIVE;
        m.turn = 0;
        m.turn_deadline_ms = clock::timestamp_ms(clock) + TURN_CLOCK_MS;
    }

    /// Active player throws at an unrevealed cup. Cup type is drawn dynamically via `sui::random`
    /// so no hidden cup layout ever exists in plaintext on-chain (non-public `entry fun`).
    entry fun shoot_cup<T>(
        config: &PongConfig,
        m: &mut PongMatch<T>,
        cup_index: u8,
        rnd: &Random,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(m.stage == STAGE_LIVE, EWrongStage);
        assert!(cup_index < TOTAL_CUPS, EInvalidCup);
        let now = clock::timestamp_ms(clock);
        assert!(now <= m.turn_deadline_ms, ETurnExpired);

        let shooter = ctx.sender();
        let is_a = m.turn == 0;
        if (is_a) {
            assert!(shooter == m.player_a, ENotYourTurn);
        } else {
            assert!(shooter == m.player_b, ENotYourTurn);
        };

        let slot = vector::borrow_mut(&mut m.revealed_cups, (cup_index as u64));
        assert!(*slot == CUP_UNREVEALED, ECupAlreadyShot);

        // On-demand hypergeometric draw from remaining unrevealed cups
        let total_unrevealed = m.safe_remaining + m.shield_remaining + m.death_remaining;
        let mut gen = random::new_generator(rnd, ctx);
        let roll = random::generate_u8_in_range(&mut gen, 1, total_unrevealed);

        let cup_type = if (roll <= m.death_remaining) {
            m.death_remaining = m.death_remaining - 1;
            CUP_DEATH
        } else if (roll <= m.death_remaining + m.shield_remaining) {
            m.shield_remaining = m.shield_remaining - 1;
            CUP_SHIELD
        } else {
            m.safe_remaining = m.safe_remaining - 1;
            CUP_SAFE
        };
        *slot = cup_type;

        if (cup_type == CUP_SAFE) {
            if (is_a) {
                let pts = streak_points(m.streak_a);
                m.score_a = m.score_a + pts;
                m.streak_a = m.streak_a + 1;
            } else {
                let pts = streak_points(m.streak_b);
                m.score_b = m.score_b + pts;
                m.streak_b = m.streak_b + 1;
            };
        } else if (cup_type == CUP_SHIELD) {
            if (is_a) {
                m.score_a = m.score_a + 180;
                m.shield_a = true;
            } else {
                m.score_b = m.score_b + 180;
                m.shield_b = true;
            };
        } else {
            let shielded = if (is_a) { m.shield_a } else { m.shield_b };
            if (shielded) {
                if (is_a) { m.shield_a = false; } else { m.shield_b = false; };
            } else {
                let win_addr = if (is_a) { m.player_b } else { m.player_a };
                event::emit(PongShotEvent {
                    match_id: object::id(m),
                    shooter,
                    cup_index,
                    cup_type,
                    score_a: m.score_a,
                    score_b: m.score_b,
                });
                settle_winner(config, m, win_addr, ctx);
                return
            };
        };

        event::emit(PongShotEvent {
            match_id: object::id(m),
            shooter,
            cup_index,
            cup_type,
            score_a: m.score_a,
            score_b: m.score_b,
        });

        let pa = m.player_a;
        let pb = m.player_b;
        if (m.score_a >= TARGET_SCORE) {
            settle_winner(config, m, pa, ctx);
        } else if (m.score_b >= TARGET_SCORE) {
            settle_winner(config, m, pb, ctx);
        } else if (m.safe_remaining == 0 && m.shield_remaining == 0) {
            if (m.score_a > m.score_b) {
                settle_winner(config, m, pa, ctx);
            } else if (m.score_b > m.score_a) {
                settle_winner(config, m, pb, ctx);
            } else {
                // Fair 50/50 split on exact score tie (0% fee)
                settle_tie(m, ctx);
            };
        } else {
            m.turn = if (is_a) { 1 } else { 0 };
            m.turn_deadline_ms = now + TURN_CLOCK_MS;
        };
    }

    /// Anti-griefing: if active player misses the 10-second shot clock, opponent claims the pot.
    public fun claim_timeout_win<T>(
        config: &PongConfig,
        m: &mut PongMatch<T>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(m.stage == STAGE_LIVE, EWrongStage);
        assert!(clock::timestamp_ms(clock) > m.turn_deadline_ms, ETurnNotExpired);
        let winner = if (m.turn == 0) { m.player_b } else { m.player_a };
        settle_winner(config, m, winner, ctx);
    }

    fun streak_points(streak: u64): u64 {
        if (streak == 0) { 100 }
        else if (streak == 1) { 160 }
        else if (streak == 2) { 260 }
        else { 420 }
    }

    fun settle_winner<T>(config: &PongConfig, m: &mut PongMatch<T>, winner: address, ctx: &mut TxContext) {
        m.stage = STAGE_SETTLED;
        m.winner = winner;
        let total_pot = balance::value(&m.pot);
        let rake = (((total_pot as u128) * (RAKE_BPS as u128)) / 10_000u128) as u64;
        if (rake > 0) {
            let rake_bal = balance::split(&mut m.pot, rake);
            transfer::public_transfer(coin::from_balance(rake_bal, ctx), config.treasury);
        };
        let payout = balance::value(&m.pot);
        let win_bal = balance::withdraw_all(&mut m.pot);
        transfer::public_transfer(coin::from_balance(win_bal, ctx), winner);

        event::emit(PongSettledEvent {
            match_id: object::id(m),
            winner,
            payout,
            rake,
            tied: false,
        });
    }

    fun settle_tie<T>(m: &mut PongMatch<T>, ctx: &mut TxContext) {
        m.stage = STAGE_SETTLED;
        let total = balance::value(&m.pot);
        let half = total / 2;
        let bal_a = balance::split(&mut m.pot, half);
        let bal_b = balance::withdraw_all(&mut m.pot);
        transfer::public_transfer(coin::from_balance(bal_a, ctx), m.player_a);
        transfer::public_transfer(coin::from_balance(bal_b, ctx), m.player_b);

        event::emit(PongSettledEvent {
            match_id: object::id(m),
            winner: @0x0,
            payout: total,
            rake: 0,
            tied: true,
        });
    }
}
