package com.apta.directmanager;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Host of the PMS workspace modules: direct manage, auth and settings (users). The modules bring their own
 * entities, repositories and migrations through auto-configuration, so never add @EntityScan or
 * @EnableJpaRepositories here (it would replace the scanning they rely on).
 */
@SpringBootApplication
public class DirectManagerApplication {

    public static void main(String[] args) {
        SpringApplication.run(DirectManagerApplication.class, args);
    }
}
