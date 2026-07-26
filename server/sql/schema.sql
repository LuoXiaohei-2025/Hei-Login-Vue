-- ============================================================
-- Hei Login - 数据库 Schema (Node.js 版本)
-- 数据库名由安装向导创建；此文件仅包含表结构与初始数据。
-- 表前缀默认 p_，安装向导会按用户填写的前缀替换。
-- 注意：执行前安装向导会移除所有 -- 注释行，避免注释干扰 SQL 分割。
-- ============================================================

-- -----------------------------------------------------------
-- 用户表
-- -----------------------------------------------------------
CREATE TABLE `p_users` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `username`      VARCHAR(50)  NOT NULL COMMENT '用户名',
    `email`         VARCHAR(255) NOT NULL COMMENT '邮箱',
    `password_hash` VARCHAR(255) NOT NULL COMMENT '密码哈希',
    `nickname`      VARCHAR(100) DEFAULT NULL COMMENT '昵称',
    `avatar`        VARCHAR(500) DEFAULT NULL COMMENT '头像URL',
    `status`        TINYINT      NOT NULL DEFAULT 1 COMMENT '状态: 1=正常, 0=禁用',
    `email_verified_at` DATETIME DEFAULT NULL COMMENT '邮箱验证时间',
    `last_login_at`    DATETIME DEFAULT NULL COMMENT '最后登录时间',
    `last_login_ip`    VARCHAR(45) DEFAULT NULL COMMENT '最后登录IP',
    `login_attempts`   INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '连续登录失败次数',
    `locked_until`     DATETIME DEFAULT NULL COMMENT '锁定到期时间',
    `created_at`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_username` (`username`),
    UNIQUE KEY `uk_email` (`email`),
    KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- -----------------------------------------------------------
-- 开发者表
-- status: 0=待审核, 1=已通过, 2=已拒绝, 3=已禁用
-- -----------------------------------------------------------
CREATE TABLE `p_developers` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `email`         VARCHAR(255) NOT NULL COMMENT '邮箱',
    `qq`            VARCHAR(20)  NOT NULL COMMENT 'QQ号',
    `password_hash` VARCHAR(255) NOT NULL COMMENT '密码哈希',
    `status`        TINYINT      NOT NULL DEFAULT 0 COMMENT '状态: 0=待审核, 1=已通过, 2=已拒绝, 3=已禁用',
    `role`          VARCHAR(20)  NOT NULL DEFAULT 'developer' COMMENT '角色: super_admin=超级管理员, admin=管理员, developer=普通开发者',
    `reject_reason` VARCHAR(255) DEFAULT NULL COMMENT '拒绝原因（status=2时）',
    `reviewed_at`   DATETIME     DEFAULT NULL COMMENT '审核时间',
    `reviewed_by`   BIGINT UNSIGNED DEFAULT NULL COMMENT '审核人（开发者ID）',
    `last_login_at` DATETIME     DEFAULT NULL COMMENT '最后登录时间',
    `last_login_ip` VARCHAR(45)  DEFAULT NULL COMMENT '最后登录IP',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_email` (`email`),
    UNIQUE KEY `uk_qq` (`qq`),
    KEY `idx_status` (`status`),
    KEY `idx_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='开发者表';

-- -----------------------------------------------------------
-- 第三方应用表
-- redirect_uri 字段存储多个回调地址，换行分隔
-- -----------------------------------------------------------
CREATE TABLE `p_applications` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id`       BIGINT UNSIGNED DEFAULT NULL COMMENT '创建者用户ID',
    `app_key`       VARCHAR(64)  NOT NULL COMMENT 'App Key (client_id)',
    `app_secret`    VARCHAR(255) NOT NULL COMMENT 'App Secret (bcrypt哈希存储)',
    `name`          VARCHAR(100) NOT NULL COMMENT '应用名称',
    `description`   VARCHAR(500) DEFAULT NULL COMMENT '应用描述',
    `homepage_url`  VARCHAR(500) DEFAULT NULL COMMENT '主页URL',
    `logo_url`      VARCHAR(500) DEFAULT NULL COMMENT 'Logo URL',
    `redirect_uri`  TEXT COMMENT '回调地址(多个换行分隔)',
    `scopes`        VARCHAR(500) DEFAULT 'basic' COMMENT '默认权限范围',
    `grant_types`   VARCHAR(200) DEFAULT 'authorization_code,refresh_token' COMMENT '支持的授权类型',
    `status`        TINYINT      NOT NULL DEFAULT 1 COMMENT '状态: 1=正常, 0=禁用',
    `is_trusted`    TINYINT      NOT NULL DEFAULT 0 COMMENT '是否受信任(受信任应用跳过授权确认)',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_app_key` (`app_key`),
    KEY `idx_user` (`user_id`),
    KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='第三方应用表';

-- -----------------------------------------------------------
-- OAuth2 授权码表
-- -----------------------------------------------------------
CREATE TABLE `p_oauth_auth_codes` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `code`          VARCHAR(100) NOT NULL COMMENT '授权码',
    `user_id`       BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `app_id`        BIGINT UNSIGNED NOT NULL COMMENT '应用ID',
    `scopes`        VARCHAR(500) DEFAULT NULL COMMENT '授权范围',
    `redirect_uri`  VARCHAR(500) DEFAULT NULL COMMENT '回调地址',
    `code_challenge` VARCHAR(128) DEFAULT NULL COMMENT 'PKCE code_challenge',
    `code_challenge_method` VARCHAR(10) DEFAULT NULL COMMENT 'PKCE方法: S256|plain',
    `used`          TINYINT      NOT NULL DEFAULT 0 COMMENT '是否已使用(一次性)',
    `expires_at`    DATETIME     NOT NULL COMMENT '过期时间',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_code` (`code`),
    KEY `idx_app_user` (`app_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='OAuth2授权码表';

-- -----------------------------------------------------------
-- OAuth2 Access Token 表
-- -----------------------------------------------------------
CREATE TABLE `p_oauth_access_tokens` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `access_token`  VARCHAR(128) NOT NULL COMMENT 'Access Token',
    `user_id`       BIGINT UNSIGNED DEFAULT NULL COMMENT '用户ID(client_credentials时为NULL)',
    `app_id`        BIGINT UNSIGNED NOT NULL COMMENT '应用ID',
    `scopes`        VARCHAR(500) DEFAULT NULL COMMENT '授权范围',
    `revoked`       TINYINT      NOT NULL DEFAULT 0 COMMENT '是否已撤销',
    `expires_at`    DATETIME     NOT NULL COMMENT '过期时间',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_token` (`access_token`),
    KEY `idx_app_user` (`app_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='OAuth2 Access Token表';

-- -----------------------------------------------------------
-- OAuth2 Refresh Token 表
-- -----------------------------------------------------------
CREATE TABLE `p_oauth_refresh_tokens` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `refresh_token` VARCHAR(128) NOT NULL COMMENT 'Refresh Token',
    `access_token_id` BIGINT UNSIGNED NOT NULL COMMENT '关联的Access Token ID',
    `app_id`        BIGINT UNSIGNED NOT NULL COMMENT '应用ID',
    `user_id`       BIGINT UNSIGNED DEFAULT NULL COMMENT '用户ID',
    `scopes`        VARCHAR(500) DEFAULT NULL COMMENT '授权范围',
    `revoked`       TINYINT      NOT NULL DEFAULT 0 COMMENT '是否已撤销',
    `expires_at`    DATETIME     NOT NULL COMMENT '过期时间',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_token` (`refresh_token`),
    KEY `idx_access_token` (`access_token_id`),
    KEY `idx_app` (`app_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='OAuth2 Refresh Token表';

-- -----------------------------------------------------------
-- 用户授权记录表（用户对应用的授权）
-- -----------------------------------------------------------
CREATE TABLE `p_oauth_user_consents` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id`       BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `app_id`        BIGINT UNSIGNED NOT NULL COMMENT '应用ID',
    `scopes`        VARCHAR(500) NOT NULL COMMENT '授权范围',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_app` (`user_id`, `app_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户授权记录表';

-- -----------------------------------------------------------
-- 用户登录日志表
-- -----------------------------------------------------------
CREATE TABLE `p_login_logs` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id`       BIGINT UNSIGNED DEFAULT NULL COMMENT '用户ID',
    `ip`            VARCHAR(45)  DEFAULT NULL COMMENT 'IP地址',
    `user_agent`    VARCHAR(500) DEFAULT NULL COMMENT 'User-Agent',
    `success`       TINYINT      NOT NULL DEFAULT 1 COMMENT '1=成功, 0=失败',
    `message`       VARCHAR(255) DEFAULT NULL COMMENT '登录消息/失败原因',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_user` (`user_id`),
    KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='登录日志表';

-- -----------------------------------------------------------
-- 验证码表
-- purpose: register | reset_password | developer_register
-- -----------------------------------------------------------
CREATE TABLE `p_verify_codes` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `email`         VARCHAR(255) NOT NULL COMMENT '验证目标邮箱',
    `code`          VARCHAR(20)  NOT NULL COMMENT '验证码',
    `purpose`       VARCHAR(30)  NOT NULL DEFAULT 'register' COMMENT '用途: register|reset_password|developer_register',
    `attempts`      INT          NOT NULL DEFAULT 0 COMMENT '已验证尝试次数',
    `used`          TINYINT      NOT NULL DEFAULT 0 COMMENT '是否已使用(0未使用,1已使用)',
    `expires_at`    DATETIME     NOT NULL COMMENT '过期时间',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_email_purpose` (`email`, `purpose`),
    KEY `idx_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='验证码表';

-- -----------------------------------------------------------
-- 黑名单表（封禁账户/IP）
-- type: account=封禁账户, ip=封禁IP/CIDR
-- -----------------------------------------------------------
CREATE TABLE `p_blacklist` (
    `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `type`        VARCHAR(20)  NOT NULL COMMENT '类型: account=封禁账户, ip=封禁IP',
    `target`      VARCHAR(100) NOT NULL COMMENT '目标值: user_id 或 IP/CIDR',
    `reason`      VARCHAR(500) DEFAULT NULL COMMENT '封禁原因',
    `expires_at`  DATETIME     DEFAULT NULL COMMENT '过期时间（NULL=永久封禁）',
    `created_by`  BIGINT UNSIGNED DEFAULT NULL COMMENT '操作人（开发者ID）',
    `created_at`  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_type_target` (`type`, `target`),
    KEY `idx_type` (`type`),
    KEY `idx_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='黑名单表';

-- -----------------------------------------------------------
-- 网站设置表（后台可编辑：站点名/网页标题/Logo文字等）
-- -----------------------------------------------------------
CREATE TABLE `p_settings` (
    `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `skey`          VARCHAR(100) NOT NULL COMMENT '配置键',
    `svalue`        TEXT         NOT NULL COMMENT '配置值',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_skey` (`skey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='网站设置表';

-- 默认设置数据
INSERT INTO `p_settings` (`skey`, `svalue`) VALUES
('site_name',       'Hei Login'),
('site_title',      'Hei Login - 统一账号通行证平台'),
('site_description','一次登录，多平台通行。基于标准OAuth2.0协议，提供安全的用户认证、授权与应用管理能力。'),
('site_logo_text',  'H'),
('site_icp',        ''),
('site_footer',     'Powered by Hei Login');

-- -----------------------------------------------------------
-- 用户文档表
-- status: 0=草稿, 1=发布
-- -----------------------------------------------------------
CREATE TABLE `p_documents` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `title`         VARCHAR(255) NOT NULL COMMENT '文档标题',
    `slug`          VARCHAR(255) NOT NULL COMMENT 'URL标识',
    `content`       MEDIUMTEXT   NOT NULL COMMENT 'Markdown内容',
    `category`      VARCHAR(100) NOT NULL DEFAULT '默认' COMMENT '分类',
    `sort_order`    INT          NOT NULL DEFAULT 0 COMMENT '排序(越小越靠前)',
    `status`        TINYINT      NOT NULL DEFAULT 1 COMMENT '1=发布, 0=草稿',
    `views`         BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '浏览量',
    `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_slug` (`slug`),
    KEY `idx_category` (`category`),
    KEY `idx_status_sort` (`status`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户文档表';

-- 插入示例文档
INSERT INTO `p_documents` (`title`, `slug`, `content`, `category`, `sort_order`, `status`) VALUES
('新手指南', 'getting-started', '# 新手指南\n\n欢迎来到 Hei Login！\n\n## 注册账号\n\n1. 点击右上角「注册」\n2. 填写用户名、邮箱\n3. 点击「发送验证码」获取邮箱验证码\n4. 设置密码（至少8位，含大小写字母和数字）\n5. 提交注册\n\n## 登录\n\n- 支持用户名或邮箱登录\n- 连续5次失败将锁定15分钟\n\n## 找回密码\n\n1. 进入「忘记密码」页面\n2. 输入注册邮箱\n3. 接收6位混合验证码\n4. 设置新密码\n\n> 提示：请妥善保管您的密码，不要告诉他人。', '入门', 1, 1),
('账号安全', 'account-security', '# 账号安全\n\n## 密码要求\n\n- 至少8位\n- 必须包含**大写字母**、**小写字母**和**数字**\n\n## 登录保护\n\n| 功能 | 说明 |\n|------|------|\n| 失败锁定 | 5次失败后锁定15分钟 |\n| 验证码 | 注册和找回密码均需邮箱验证 |\n\n## 建议\n\n- 定期修改密码\n- 不要在多个平台使用相同密码\n- 开启邮箱验证确保账号安全', '安全', 2, 1),
('应用接入', 'app-integration', '# 应用接入\n\n开发者可以通过 OAuth2.0 协议接入平台。\n\n## 创建应用\n\n1. 登录开发者账号\n2. 进入「应用管理」\n3. 创建应用，获取 `App Key` 和 `App Secret`\n\n## 授权流程\n\n```\n用户 → 应用 → Hei Login授权 → 返回code → 换取Token\n```\n\n## 支持的模式\n\n- 授权码模式（推荐Web应用）\n- 客户端凭证（服务间通信）\n- PKCE（SPA/移动端）', '开发', 3, 1);
