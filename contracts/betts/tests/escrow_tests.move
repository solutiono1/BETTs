#[test_only]
module betts::escrow_tests {
    use std::string;
    use sui::clock;
    use sui::coin;
    use sui::sui::SUI;
    use sui::test_scenario;
    use betts::escrow::{Self, AdminCap, PlatformConfig, PredictionRoom};
    use betts::identity::{Self, IdentityRegistry};

    #[test]
    #[allow(deprecated_usage)]
    fun test_full_pvp_room_settlement_and_cashback_withdraw() {
        let admin = @0xAD;
        let alice = @0xA1;
        let bob = @0xB2;

        let mut scenario = test_scenario::begin(admin);
        {
            escrow::init_for_testing(scenario.ctx());
        };

        // Alice creates a public room (1% rake, 60s dispute window)
        scenario.next_tx(alice);
        {
            let config = scenario.take_shared<PlatformConfig>();
            escrow::create_room<SUI>(
                &config,
                string::utf8(b"Will Arsenal win tonight?"),
                string::utf8(b"Sports"),
                false,
                alice,
                string::utf8(b"walrus_blob_rules_001"),
                b"sha256_rules_hash_001",
                10_000,
                60_000,
                1_000_000,
                scenario.ctx(),
            );
            test_scenario::return_shared(config);
        };

        // Alice bets $10 (10_000_000) on YES; Bob bets $10 on NO
        scenario.next_tx(alice);
        {
            let config = scenario.take_shared<PlatformConfig>();
            let mut room = scenario.take_shared<PredictionRoom<SUI>>();
            let mut clk = clock::create_for_testing(scenario.ctx());
            clock::set_for_testing(&mut clk, 5_000);

            let stake = coin::mint_for_testing<SUI>(10_000_000, scenario.ctx());
            escrow::place_bet(&config, &mut room, 1, stake, &clk, scenario.ctx());

            clock::destroy_for_testing(clk);
            test_scenario::return_shared(config);
            test_scenario::return_shared(room);
        };

        scenario.next_tx(bob);
        {
            let config = scenario.take_shared<PlatformConfig>();
            let mut room = scenario.take_shared<PredictionRoom<SUI>>();
            let mut clk = clock::create_for_testing(scenario.ctx());
            clock::set_for_testing(&mut clk, 6_000);

            let stake = coin::mint_for_testing<SUI>(10_000_000, scenario.ctx());
            escrow::place_bet(&config, &mut room, 2, stake, &clk, scenario.ctx());

            clock::destroy_for_testing(clk);
            test_scenario::return_shared(config);
            test_scenario::return_shared(room);
        };

        // Alice proposes YES after deadline, 60s dispute window elapses, finalize & claim $19.80
        scenario.next_tx(alice);
        {
            let config = scenario.take_shared<PlatformConfig>();
            let mut room = scenario.take_shared<PredictionRoom<SUI>>();
            let mut clk = clock::create_for_testing(scenario.ctx());
            clock::set_for_testing(&mut clk, 11_000);

            escrow::propose_resolution(
                &mut room,
                1,
                string::utf8(b"walrus_evidence_001"),
                &clk,
                scenario.ctx(),
            );
            clock::set_for_testing(&mut clk, 72_000);
            escrow::finalize_settlement(&config, &mut room, &clk, scenario.ctx());

            let payout = escrow::claim_payout(&mut room, scenario.ctx());
            assert!(coin::value(&payout) == 19_800_000, 100);
            coin::burn_for_testing(payout);

            clock::destroy_for_testing(clk);
            test_scenario::return_shared(config);
            test_scenario::return_shared(room);
        };

        // Admin withdraws accrued cashback pool (closes BETTS-04)
        scenario.next_tx(admin);
        {
            let cap = scenario.take_from_sender<AdminCap>();
            let config = scenario.take_shared<PlatformConfig>();
            let mut room = scenario.take_shared<PredictionRoom<SUI>>();
            escrow::withdraw_cashback_pool(&cap, &config, &mut room, scenario.ctx());
            scenario.return_to_sender(cap);
            test_scenario::return_shared(config);
            test_scenario::return_shared(room);
        };

        scenario.end();
    }

    #[test]
    #[allow(deprecated_usage)]
    fun test_permissionless_void_expired_one_sided_room() {
        let admin = @0xAD;
        let alice = @0xA1;
        let bystander = @0xCC;

        let mut scenario = test_scenario::begin(admin);
        {
            escrow::init_for_testing(scenario.ctx());
        };

        scenario.next_tx(alice);
        {
            let config = scenario.take_shared<PlatformConfig>();
            escrow::create_room<SUI>(
                &config,
                string::utf8(b"One sided test"),
                string::utf8(b"Custom"),
                true,
                alice,
                string::utf8(b"walrus_blob_002"),
                b"sha256_002",
                10_000,
                60_000,
                1_000_000,
                scenario.ctx(),
            );
            test_scenario::return_shared(config);
        };

        scenario.next_tx(alice);
        {
            let config = scenario.take_shared<PlatformConfig>();
            let mut room = scenario.take_shared<PredictionRoom<SUI>>();
            let mut clk = clock::create_for_testing(scenario.ctx());
            clock::set_for_testing(&mut clk, 5_000);
            let stake = coin::mint_for_testing<SUI>(5_000_000, scenario.ctx());
            escrow::place_bet(&config, &mut room, 1, stake, &clk, scenario.ctx());
            clock::destroy_for_testing(clk);
            test_scenario::return_shared(config);
            test_scenario::return_shared(room);
        };

        // Bystander voids expired one-sided room after deadline; Alice gets 100% refund
        scenario.next_tx(bystander);
        {
            let mut room = scenario.take_shared<PredictionRoom<SUI>>();
            let mut clk = clock::create_for_testing(scenario.ctx());
            clock::set_for_testing(&mut clk, 10_500);
            escrow::void_expired_room(&mut room, &clk);
            clock::destroy_for_testing(clk);
            test_scenario::return_shared(room);
        };

        scenario.next_tx(alice);
        {
            let mut room = scenario.take_shared<PredictionRoom<SUI>>();
            let refund = escrow::claim_payout(&mut room, scenario.ctx());
            assert!(coin::value(&refund) == 5_000_000, 101);
            coin::burn_for_testing(refund);
            test_scenario::return_shared(room);
        };

        scenario.end();
    }

    #[test]
    #[expected_failure(abort_code = betts::identity::EInvalidHandleChar)]
    fun test_identity_rejects_uppercase_chars() {
        let alice = @0xA1;
        let mut scenario = test_scenario::begin(alice);
        {
            identity::init_for_testing(scenario.ctx());
        };
        scenario.next_tx(alice);
        {
            let mut reg = scenario.take_shared<IdentityRegistry>();
            identity::claim_permanent_handle(&mut reg, string::utf8(b"Alice"), scenario.ctx());
            test_scenario::return_shared(reg);
        };
        scenario.end();
    }
}
