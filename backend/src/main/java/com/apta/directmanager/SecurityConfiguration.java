package com.apta.directmanager;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.SecurityFilterChain;
import org.strategy.workspace.auth.config.WorkspaceAuthConfigurer;

/**
 * The API chain. Login, refresh, logout and captcha (/api/v1/auth/**) and the direct webhooks
 * (/api/v1/direct/webhooks/**) have the modules' own chains; everything else under /api needs an access token.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfiguration {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll())
                // access tokens of pms-workspace-auth (RS256 JWT), stateless
                .with(WorkspaceAuthConfigurer.workspaceAuth(), Customizer.withDefaults());
        return http.build();
    }
}
