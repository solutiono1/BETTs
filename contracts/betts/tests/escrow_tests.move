#[test_only]
module betts::escrow_tests {
    use std::string;
    use sui::clock;
    use sui::coin;
    use sui::sui::SUI;
    use sui::test_scenario;
    use betts::escrow::{Self, PlatformConfig, PredictionRoom};

    #[test]
    #[allow(deprecated_usage)]
    fun test_full_pvp_room_settlement_and_rake_split() {
        let admin = @0xAD;
        let alice = @0xA1;
        let bob = @0xB2;

        let mut scenario = test_scenario::begin(admin);
        {
            escrow::init_for_testing(scenario.ctx());
        };

        // Alice creates a public room (1% rake)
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
                1_000,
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

        // Alice proposes YES, dispute window elapses, finalize & claim $19.80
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
            clock::set_for_testing(&mut clk, 12_500);
            escrow::finalize_settlement(&config, &mut room, &clk, scenario.ctx());

            let payout = escrow::claim_payout(&mut room, scenario.ctx());
            // Total pot 20_000_000, 1% rake = 200_000, net payout = 19_800_000 ($19.80)
            assert!(coin::value(&payout) == 19_800_000, 100);
            coin::burn_for_testing(payout);

            clock::destroy_for_testing(clk);
            test_scenario::return_shared(config);
            test_scenario::return_shared(room);
        };

        scenario.end();
    }
}
