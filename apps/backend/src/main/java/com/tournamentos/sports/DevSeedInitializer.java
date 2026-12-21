package com.tournamentos.sports;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Dev/test synthetic seed verifier. Never active in production profile.
 */
@Component
@Profile("dev")
@ConditionalOnProperty(name = "tournamentos.seed.enabled", havingValue = "true")
class DevSeedInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevSeedInitializer.class);
    private final SportService sportService;

    DevSeedInitializer(SportService sportService) {
        this.sportService = sportService;
    }

    @Override
    public void run(ApplicationArguments args) {
        var sports = sportService.listEnabledSports();
        log.info("TournamentOS dev seed check complete: {} enabled sport(s) loaded.", sports.size());
    }
}
