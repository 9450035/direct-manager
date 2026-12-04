package com.apta.directmanager;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Creates the first user on an empty database, so someone can sign in. Runs after the module migrations (bean
 * init) and before the auth module's AuthCredentialsBackfill (an unordered runner), which then gives the user
 * pms.workspace.auth.initial-password, admin rights from admin-usernames and a forced password change.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class AdminBootstrap implements ApplicationRunner {

    private final JdbcTemplate jdbc;
    private final String username;

    AdminBootstrap(JdbcTemplate jdbc, @Value("${app.bootstrap-admin:admin}") String username) {
        this.jdbc = jdbc;
        this.username = username;
    }

    @Override
    public void run(ApplicationArguments args) {
        Integer users = jdbc.queryForObject("select count(*) from com_users", Integer.class);
        if (users != null && users > 0) {
            return;
        }
        // shortcut: raw insert into the settings module's table; switch to its service if the schema changes
        jdbc.update("""
                insert into com_users (firstname, lastname, is_active, username, task_percent, routin_percent,
                    hours_work_month, w_performance, w_competence, w_strategic, w_process, w_system, w_top_manager,
                    user_post_line)
                values ('مدیر', 'سامانه', true, ?, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
                """, username);
    }
}
