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
        seedMenus();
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

    /**
     * The sidebar's modules and menus on an empty database, with hospital's ids and keys (onActionForm), so grants
     * copied from hospital keep pointing at the same menus. A database that has menus is left alone.
     */
    private void seedMenus() {
        Integer menus = jdbc.queryForObject("select count(*) from com_menus", Integer.class);
        if (menus != null && menus > 0) {
            return;
        }
        // shortcut: raw inserts into the menus module's tables; switch to its service if the schema changes
        jdbc.update("""
                insert into com_modules (id, module_name_fa, module_name_en, is_active, icon)
                values (8, 'تنظیمات', 'Settings', true, 'settings'), (9, 'مدیریت دایرکت', 'Direct Manage', true, 'direct')
                """);
        jdbc.update("""
                insert into com_menus (id, module_id, name_fa, name_en, on_action_form) values
                    (28, 8, 'ساختار سازمانی', 'Org charts', 'OrgCharts'),
                    (29, 8, 'مدیریت کارکنان', 'Employees', 'Employees'),
                    (30, 9, 'صندوق پیام', 'Direct Inbox', 'DirectInbox'),
                    (31, 9, 'حساب‌ها و قوانین', 'Accounts & Rules', 'DirectAccounts'),
                    (32, 9, 'آمار', 'Statistics', 'DirectStats'),
                    (33, 9, 'انتشار', 'Publish', 'DirectPublish')
                """);
    }
}
