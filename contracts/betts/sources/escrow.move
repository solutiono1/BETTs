/// BETTs — Trustless PvP Prediction Room Escrow on Sui
/// "Bet your friends, not the house. Funds locked before play, rules locked before stakes, payout automatic."
module betts::escrow {
    use std::string::String;
    use sui::balance::{Self, Balance};
    use sui::clock::{Self, Clock};
    use sui::coin::{Self, Coin};
    use sui::event;
    use sui::table::{Self, Table};

    // ===== Status Constants =====
    const STATUS_OPEN: u8 = 0;
    const STATUS_PROPOSED: u8 = 2;
    const STATUS_DISPUTED: u8 = 3;
    const STATUS_SETTLED: u8 = 4;
    const STATUS_VOIDED: u8 = 5;

    // ===== Side / Outcome Constants =====
    const SIDE_NONE: u8 = 0;
    const SIDE_YES: u8 = 1;
    const SIDE_NO: u8 = 2;

    // ===== Fee Split (out of total rake) =====
    // 50% platform, 20% creator/host, 20% player cashback, 10% dispute reserve
    const SPLIT_PLATFORM_PCT: u64 = 50;
    const SPLIT_CREATOR_PCT: u64 = 20;
    const SPLIT_CASHBACK_PCT: u64 = 20;
    const BPS_DENOMINATOR: u64 = 10_000;

    // ===== Safety Bounds =====
    const MIN_DISPUTE_WINDOW_MS: u64 = 60_000;          // 1 min minimum (prevents 0-window bypass)
    const MAX_DISPUTE_WINDOW_MS: u64 = 604_800_000;     // 7 days maximum (prevents u64 overflow)
    const RESOLUTION_GRACE_MS: u64 = 172_800_000;       // 48h grace before permissionless expired void

    // ===== Error Codes =====
    const EInvalidSide: u64 = 1;
    const EInvalidRake: u64 = 2;
    const ERoomNotOpen: u64 = 3;
    const EDeadlinePassed: u64 = 4;
    const EStakeBelowMin: u64 = 5;
    const EStakeAboveResponsibleCap: u64 = 6;
    const EUnauthorizedResolver: u64 = 7;
    const ENotParticipant: u64 = 8;
    const EInvalidStatus: u64 = 9;
    const EDisputeWindowNotElapsed: u64 = 10;
    const EDisputeWindowClosed: u64 = 11;
    const EAlreadyClaimed: u64 = 12;
    const ENothingToClaim: u64 = 13;
    const EOneSidedRoomMustVoid: u64 = 14;
    const EInvalidDisputeWindow: u64 = 15;
    const EDeadlineNotReached: u64 = 16;
    const EGracePeriodNotElapsed: u64 = 17;

    // ===== Capabilities & Config =====
    public struct AdminCap has key, store {
        id: UID,
    }

    public struct PlatformConfig has key {
        id: UID,
        default_public_rake_bps: u64,   // 100 = 1.00%
        default_private_rake_bps: u64,  // 50  = 0.50%
        max_single_stake: u64,          // responsible-play cap (base units)
        treasury_address: address,
    }

    // ===== Core PvP Prediction Room =====
    public struct PredictionRoom<phantom T> has key {
        id: UID,
        creator: address,
        resolver: address,
        question: String,
        category: String,
        is_private: bool,
        /// Walrus blob ID storing immutable JSON rules, resolution source & void clauses
        rules_walrus_blob_id: String,
        /// SHA-256 / Blake2b hash of rules JSON, locked before any stake is accepted
        rules_hash: vector<u8>,
        deadline_ms: u64,
        dispute_window_ms: u64,
        min_stake: u64,
        rake_bps: u64,
        status: u8,

        // Segregated escrow pools (never lent or yielded)
        yes_pool: Balance<T>,
        no_pool: Balance<T>,
        yes_total: u64,
        no_total: u64,
        yes_stakes: Table<address, u64>,
        no_stakes: Table<address, u64>,

        // Resolution & Dispute state
        proposed_outcome: u8,
        proposed_at_ms: u64,
        evidence_walrus_blob_id: String,
        dispute_reason_blob_id: String,
        final_outcome: u8,

        // Settlement accounting
        net_distributable_pot: u64,
        rake_collected: u64,
        creator_reward_paid: u64,
        cashback_pool: Balance<T>,
        claimed: Table<address, bool>,
    }

    // ===== Events (indexed for Trust Receipt) =====
    public struct RoomCreatedEvent has copy, drop {
        room_id: ID,
        creator: address,
        resolver: address,
        question: String,
        rules_walrus_blob_id: String,
        rules_hash: vector<u8>,
        rake_bps: u64,
        deadline_ms: u64,
        is_private: bool,
    }

    public struct StakeLockedEvent has copy, drop {
        room_id: ID,
        player: address,
        side: u8,
        amount: u64,
        yes_total: u64,
        no_total: u64,
    }

    public struct ResolutionProposedEvent has copy, drop {
        room_id: ID,
        resolver: address,
        proposed_outcome: u8,
        evidence_walrus_blob_id: String,
        dispute_ends_at_ms: u64,
    }

    public struct DisputeRaisedEvent has copy, drop {
        room_id: ID,
        challenger: address,
        dispute_reason_blob_id: String,
    }

    public struct TrustReceiptEvent has copy, drop {
        room_id: ID,
        rules_walrus_blob_id: String,
        rules_hash: vector<u8>,
        evidence_walrus_blob_id: String,
        final_outcome: u8,
        total_pot: u64,
        rake_collected: u64,
        creator_reward: u64,
        cashback_reserved: u64,
        net_distributable_pot: u64,
        voided: bool,
    }

    // ===== Init =====
    fun init(ctx: &mut TxContext) {
        transfer::transfer(
            AdminCap { id: object::new(ctx) },
            ctx.sender(),
        );
        transfer::share_object(PlatformConfig {
            id: object::new(ctx),
            default_public_rake_bps: 100,   // 1.00%
            default_private_rake_bps: 50,   // 0.50%
            max_single_stake: 500_000_000,  // 500 USDC (6 decimals) testnet cap
            treasury_address: ctx.sender(),
        });
    }

    // ===== Admin Config Management (Closes BETTS-16) =====
    public fun update_platform_config(
        _admin: &AdminCap,
        config: &mut PlatformConfig,
        new_public_rake_bps: u64,
        new_private_rake_bps: u64,
        new_max_single_stake: u64,
        new_treasury: address,
    ) {
        assert!(new_public_rake_bps <= 250 && new_private_rake_bps <= 250, EInvalidRake);
        config.default_public_rake_bps = new_public_rake_bps;
        config.default_private_rake_bps = new_private_rake_bps;
        config.max_single_stake = new_max_single_stake;
        config.treasury_address = new_treasury;
    }

    // ===== Create Prediction Room =====
    public fun create_room<T>(
        config: &PlatformConfig,
        question: String,
        category: String,
        is_private: bool,
        resolver: address,
        rules_walrus_blob_id: String,
        rules_hash: vector<u8>,
        deadline_ms: u64,
        dispute_window_ms: u64,
        min_stake: u64,
        ctx: &mut TxContext,
    ) {
        assert!(min_stake > 0, EStakeBelowMin);
        assert!(
            dispute_window_ms >= MIN_DISPUTE_WINDOW_MS && dispute_window_ms <= MAX_DISPUTE_WINDOW_MS,
            EInvalidDisputeWindow
        );
        let rake_bps = if (is_private) {
            config.default_private_rake_bps
        } else {
            config.default_public_rake_bps
        };
        assert!(rake_bps <= 250, EInvalidRake); // hard safety ceiling: max 2.5%

        let room = PredictionRoom<T> {
            id: object::new(ctx),
            creator: ctx.sender(),
            resolver,
            question,
            category,
            is_private,
            rules_walrus_blob_id,
            rules_hash,
            deadline_ms,
            dispute_window_ms,
            min_stake,
            rake_bps,
            status: STATUS_OPEN,
            yes_pool: balance::zero<T>(),
            no_pool: balance::zero<T>(),
            yes_total: 0,
            no_total: 0,
            yes_stakes: table::new(ctx),
            no_stakes: table::new(ctx),
            proposed_outcome: SIDE_NONE,
            proposed_at_ms: 0,
            evidence_walrus_blob_id: std::string::utf8(b""),
            dispute_reason_blob_id: std::string::utf8(b""),
            final_outcome: SIDE_NONE,
            net_distributable_pot: 0,
            rake_collected: 0,
            creator_reward_paid: 0,
            cashback_pool: balance::zero<T>(),
            claimed: table::new(ctx),
        };

        event::emit(RoomCreatedEvent {
            room_id: object::id(&room),
            creator: room.creator,
            resolver: room.resolver,
            question: room.question,
            rules_walrus_blob_id: room.rules_walrus_blob_id,
            rules_hash: room.rules_hash,
            rake_bps: room.rake_bps,
            deadline_ms: room.deadline_ms,
            is_private: room.is_private,
        });

        transfer::share_object(room);
    }

    // ===== Lock Stake into Escrow =====
    public fun place_bet<T>(
        config: &PlatformConfig,
        room: &mut PredictionRoom<T>,
        side: u8,
        payment: Coin<T>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(room.status == STATUS_OPEN, ERoomNotOpen);
        assert!(clock::timestamp_ms(clock) < room.deadline_ms, EDeadlinePassed);
        assert!(side == SIDE_YES || side == SIDE_NO, EInvalidSide);

        let amount = coin::value(&payment);
        assert!(amount >= room.min_stake, EStakeBelowMin);

        let player = ctx.sender();
        // Enforce cumulative per-player responsible-play cap across both sides (Closes BETTS-12)
        let prev_yes = if (table::contains(&room.yes_stakes, player)) {
            *table::borrow(&room.yes_stakes, player)
        } else { 0 };
        let prev_no = if (table::contains(&room.no_stakes, player)) {
            *table::borrow(&room.no_stakes, player)
        } else { 0 };
        assert!(prev_yes + prev_no + amount <= config.max_single_stake, EStakeAboveResponsibleCap);

        let coin_balance = coin::into_balance(payment);

        if (side == SIDE_YES) {
            balance::join(&mut room.yes_pool, coin_balance);
            room.yes_total = room.yes_total + amount;
            if (table::contains(&room.yes_stakes, player)) {
                let prev = table::borrow_mut(&mut room.yes_stakes, player);
                *prev = *prev + amount;
            } else {
                table::add(&mut room.yes_stakes, player, amount);
            };
        } else {
            balance::join(&mut room.no_pool, coin_balance);
            room.no_total = room.no_total + amount;
            if (table::contains(&room.no_stakes, player)) {
                let prev = table::borrow_mut(&mut room.no_stakes, player);
                *prev = *prev + amount;
            } else {
                table::add(&mut room.no_stakes, player, amount);
            };
        };

        event::emit(StakeLockedEvent {
            room_id: object::id(room),
            player,
            side,
            amount,
            yes_total: room.yes_total,
            no_total: room.no_total,
        });
    }

    // ===== Propose Resolution (Starts Dispute Window) =====
    public fun propose_resolution<T>(
        room: &mut PredictionRoom<T>,
        outcome: u8,
        evidence_walrus_blob_id: String,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(room.status == STATUS_OPEN, EInvalidStatus);
        assert!(ctx.sender() == room.resolver, EUnauthorizedResolver);
        assert!(outcome == SIDE_YES || outcome == SIDE_NO, EInvalidSide);
        assert!(room.yes_total > 0 && room.no_total > 0, EOneSidedRoomMustVoid);

        let now = clock::timestamp_ms(clock);
        assert!(now >= room.deadline_ms, EDeadlineNotReached);
        room.status = STATUS_PROPOSED;
        room.proposed_outcome = outcome;
        room.proposed_at_ms = now;
        room.evidence_walrus_blob_id = evidence_walrus_blob_id;

        event::emit(ResolutionProposedEvent {
            room_id: object::id(room),
            resolver: ctx.sender(),
            proposed_outcome: outcome,
            evidence_walrus_blob_id: room.evidence_walrus_blob_id,
            dispute_ends_at_ms: now + room.dispute_window_ms,
        });
    }

    // ===== Raise Dispute (Any Staked Participant) =====
    public fun raise_dispute<T>(
        room: &mut PredictionRoom<T>,
        dispute_reason_blob_id: String,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(room.status == STATUS_PROPOSED, EInvalidStatus);
        let sender = ctx.sender();
        let is_staker = table::contains(&room.yes_stakes, sender)
            || table::contains(&room.no_stakes, sender);
        assert!(is_staker, ENotParticipant);

        let now = clock::timestamp_ms(clock);
        assert!(now < room.proposed_at_ms + room.dispute_window_ms, EDisputeWindowClosed);

        room.status = STATUS_DISPUTED;
        room.dispute_reason_blob_id = dispute_reason_blob_id;

        event::emit(DisputeRaisedEvent {
            room_id: object::id(room),
            challenger: sender,
            dispute_reason_blob_id: room.dispute_reason_blob_id,
        });
    }

    // ===== Finalize Settlement After Clean Dispute Window =====
    public fun finalize_settlement<T>(
        config: &PlatformConfig,
        room: &mut PredictionRoom<T>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(room.status == STATUS_PROPOSED, EInvalidStatus);
        let now = clock::timestamp_ms(clock);
        assert!(now >= room.proposed_at_ms + room.dispute_window_ms, EDisputeWindowNotElapsed);

        let outcome = room.proposed_outcome;
        settle_internal(config, room, outcome, ctx);
    }

    // ===== Arbitrator Settlement (For Disputed Rooms) =====
    public fun arbitrate_dispute<T>(
        _admin: &AdminCap,
        config: &PlatformConfig,
        room: &mut PredictionRoom<T>,
        final_outcome: u8,
        ctx: &mut TxContext,
    ) {
        assert!(room.status == STATUS_DISPUTED, EInvalidStatus);
        if (final_outcome == SIDE_NONE) {
            void_internal(room);
        } else {
            assert!(final_outcome == SIDE_YES || final_outcome == SIDE_NO, EInvalidSide);
            settle_internal(config, room, final_outcome, ctx);
        };
    }

    // ===== Void Room (0% Rake, 100% Refund) =====
    // Restricted to STATUS_OPEN (before proposal) to eliminate free-option voiding (Closes BETTS-06).
    public fun void_room<T>(
        room: &mut PredictionRoom<T>,
        ctx: &mut TxContext,
    ) {
        assert!(room.status == STATUS_OPEN, EInvalidStatus);
        assert!(ctx.sender() == room.resolver || ctx.sender() == room.creator, EUnauthorizedResolver);
        void_internal(room);
    }

    /// Permissionless timeout void: anyone can void an expired one-sided room immediately after
    /// deadline, OR an abandoned open room after RESOLUTION_GRACE_MS (Closes BETTS-06 lockup).
    public fun void_expired_room<T>(
        room: &mut PredictionRoom<T>,
        clock: &Clock,
    ) {
        assert!(room.status == STATUS_OPEN, EInvalidStatus);
        let now = clock::timestamp_ms(clock);
        let one_sided = room.yes_total == 0 || room.no_total == 0;
        if (one_sided) {
            assert!(now >= room.deadline_ms, EDeadlineNotReached);
        } else {
            assert!(now >= room.deadline_ms + RESOLUTION_GRACE_MS, EGracePeriodNotElapsed);
        };
        void_internal(room);
    }

    /// Withdraws accrued cashback_pool to the cashback/incentives treasury (Closes BETTS-04 lockup).
    public fun withdraw_cashback_pool<T>(
        _admin: &AdminCap,
        config: &PlatformConfig,
        room: &mut PredictionRoom<T>,
        ctx: &mut TxContext,
    ) {
        assert!(room.status == STATUS_SETTLED, EInvalidStatus);
        let avail = balance::value(&room.cashback_pool);
        assert!(avail > 0, ENothingToClaim);
        let cb = balance::withdraw_all(&mut room.cashback_pool);
        transfer::public_transfer(coin::from_balance(cb, ctx), config.treasury_address);
    }

    // ===== Claim Payout or Void Refund =====
    public fun claim_payout<T>(
        room: &mut PredictionRoom<T>,
        ctx: &mut TxContext,
    ): Coin<T> {
        assert!(room.status == STATUS_SETTLED || room.status == STATUS_VOIDED, EInvalidStatus);
        let player = ctx.sender();
        assert!(!table::contains(&room.claimed, player), EAlreadyClaimed);
        table::add(&mut room.claimed, player, true);

        if (room.status == STATUS_VOIDED) {
            let mut refund_amt: u64 = 0;
            if (table::contains(&room.yes_stakes, player)) {
                refund_amt = refund_amt + *table::borrow(&room.yes_stakes, player);
            };
            if (table::contains(&room.no_stakes, player)) {
                refund_amt = refund_amt + *table::borrow(&room.no_stakes, player);
            };
            assert!(refund_amt > 0, ENothingToClaim);

            let mut out = balance::zero<T>();
            let yes_avail = balance::value(&room.yes_pool);
            if (yes_avail >= refund_amt) {
                balance::join(&mut out, balance::split(&mut room.yes_pool, refund_amt));
            } else {
                if (yes_avail > 0) {
                    balance::join(&mut out, balance::split(&mut room.yes_pool, yes_avail));
                };
                let rem = refund_amt - yes_avail;
                balance::join(&mut out, balance::split(&mut room.no_pool, rem));
            };
            return coin::from_balance(out, ctx)
        };

        // Settled: proportional share of net_distributable_pot for winning side
        let (winning_total, player_win_stake) = if (room.final_outcome == SIDE_YES) {
            let s = if (table::contains(&room.yes_stakes, player)) {
                *table::borrow(&room.yes_stakes, player)
            } else { 0 };
            (room.yes_total, s)
        } else {
            let s = if (table::contains(&room.no_stakes, player)) {
                *table::borrow(&room.no_stakes, player)
            } else { 0 };
            (room.no_total, s)
        };

        assert!(player_win_stake > 0, ENothingToClaim);
        let payout_amt = ((player_win_stake as u128) * (room.net_distributable_pot as u128) / (winning_total as u128)) as u64;
        let coin_balance = balance::split(&mut room.yes_pool, payout_amt);
        coin::from_balance(coin_balance, ctx)
    }

    // ===== Internal Helpers =====
    fun settle_internal<T>(
        config: &PlatformConfig,
        room: &mut PredictionRoom<T>,
        outcome: u8,
        ctx: &mut TxContext,
    ) {
        // Combine pools into yes_pool as the unified settlement vault
        let no_bal = balance::withdraw_all(&mut room.no_pool);
        balance::join(&mut room.yes_pool, no_bal);

        let total_pot = balance::value(&room.yes_pool);
        // u128 intermediate math eliminates u64 overflow on high-decimal tokens (Closes BETTS-11)
        let rake_total = (((total_pot as u128) * (room.rake_bps as u128)) / (BPS_DENOMINATOR as u128)) as u64;

        let platform_share = (((rake_total as u128) * (SPLIT_PLATFORM_PCT as u128)) / 100u128) as u64;
        let creator_share = (((rake_total as u128) * (SPLIT_CREATOR_PCT as u128)) / 100u128) as u64;
        let cashback_share = (((rake_total as u128) * (SPLIT_CASHBACK_PCT as u128)) / 100u128) as u64;
        let dispute_reserve = rake_total - platform_share - creator_share - cashback_share;

        if (platform_share + dispute_reserve > 0) {
            let plat_coin = coin::from_balance(
                balance::split(&mut room.yes_pool, platform_share + dispute_reserve),
                ctx,
            );
            transfer::public_transfer(plat_coin, config.treasury_address);
        };
        if (creator_share > 0) {
            let creator_coin = coin::from_balance(
                balance::split(&mut room.yes_pool, creator_share),
                ctx,
            );
            transfer::public_transfer(creator_coin, room.creator);
        };
        if (cashback_share > 0) {
            balance::join(
                &mut room.cashback_pool,
                balance::split(&mut room.yes_pool, cashback_share),
            );
        };

        room.status = STATUS_SETTLED;
        room.final_outcome = outcome;
        room.rake_collected = rake_total;
        room.creator_reward_paid = creator_share;
        room.net_distributable_pot = balance::value(&room.yes_pool);

        event::emit(TrustReceiptEvent {
            room_id: object::id(room),
            rules_walrus_blob_id: room.rules_walrus_blob_id,
            rules_hash: room.rules_hash,
            evidence_walrus_blob_id: room.evidence_walrus_blob_id,
            final_outcome: outcome,
            total_pot,
            rake_collected: rake_total,
            creator_reward: creator_share,
            cashback_reserved: cashback_share,
            net_distributable_pot: room.net_distributable_pot,
            voided: false,
        });
    }

    fun void_internal<T>(room: &mut PredictionRoom<T>) {
        room.status = STATUS_VOIDED;
        room.final_outcome = SIDE_NONE;
        room.rake_collected = 0;

        event::emit(TrustReceiptEvent {
            room_id: object::id(room),
            rules_walrus_blob_id: room.rules_walrus_blob_id,
            rules_hash: room.rules_hash,
            evidence_walrus_blob_id: room.evidence_walrus_blob_id,
            final_outcome: SIDE_NONE,
            total_pot: room.yes_total + room.no_total,
            rake_collected: 0,
            creator_reward: 0,
            cashback_reserved: 0,
            net_distributable_pot: room.yes_total + room.no_total,
            voided: true,
        });
    }

    // ===== Test-only Init Helper =====
    #[test_only]
    public fun init_for_testing(ctx: &mut TxContext) {
        init(ctx);
    }
}
