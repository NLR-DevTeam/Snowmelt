export function siteSettingsSectionsHtml(options: { extended?: boolean; database?: boolean } = {}) {
	const extended = options.extended === true;
	return /* html */ `
		<section aria-labelledby="settings-site-title">
			<h2 class="section-title" id="settings-site-title">站点信息</h2>
			<p class="section-desc">用于页面标题、登录元数据和皮肤链接的站点名称与地址</p>

			<div class="form-stack">
				<s-text-field id="settings-app-name" label="站点名称">
					<div slot="text" id="settings-app-name-error" role="alert" hidden></div>
				</s-text-field>

				<s-text-field id="settings-app-url" label="站点地址" placeholder="https://example.com">
					<div slot="text" id="settings-app-url-error" role="alert" hidden></div>
				</s-text-field>

				<div class="field">
					<span class="field-label">站点图标（Favicon）</span>
					<div class="favicon-upload-row">
						<div class="favicon-preview" id="settings-favicon-preview" hidden>
							<img id="settings-favicon-image" alt="站点图标预览" width="24" height="24" />
						</div>
						<input id="settings-favicon-file" class="visually-hidden" type="file" accept="image/*,.ico" />
						<div class="file-picker-row">
							<s-button type="outlined" id="settings-favicon-pick">选择图标文件</s-button>
							<span class="field-hint" id="settings-favicon-filename">未选择文件</span>
						</div>
						<s-button type="text" id="settings-favicon-remove" hidden>移除图标</s-button>
					</div>
					<p class="field-error" id="settings-favicon-error" role="alert" hidden></p>
				</div>
			</div>
		</section>

		<s-divider class="section-divider"></s-divider>

		<section aria-labelledby="settings-registration-title">
			<h2 class="section-title" id="settings-registration-title">注册设置</h2>
			<p class="section-desc">控制是否允许新用户自行注册，以及允许使用的邮箱后缀</p>

			<div class="form-stack">
				<div class="switch-row">
					<div class="switch-copy"><span>允许用户自行注册</span></div>
					<s-switch id="settings-registration-allowed" aria-label="允许用户自行注册"></s-switch>
				</div>

				<div class="auth-field-group">
					<s-text-field id="settings-registration-suffixes" label="允许的邮箱后缀">
						<div slot="text" id="settings-registration-suffixes-error" role="alert" hidden></div>
					</s-text-field>
					<p class="field-hint">以逗号分隔，留空表示允许任意邮箱，例如 qq.com、163.com</p>
				</div>
			</div>
		</section>

		${
			extended
				? /* html */ `
		<s-divider class="section-divider"></s-divider>

		<section aria-labelledby="settings-player-title">
			<h2 class="section-title" id="settings-player-title">玩家设置</h2>
			<p class="section-desc">控制用户能否自行更改皮肤、玩家名，以及提交账号删除请求</p>

			<div class="form-stack">
				<div class="switch-row">
					<div class="switch-copy"><span>允许用户自行更改皮肤</span></div>
					<s-switch id="settings-self-skin-change" aria-label="允许用户自行更改皮肤"></s-switch>
				</div>

				<div class="switch-row">
					<div class="switch-copy"><span>允许用户自行修改玩家名</span></div>
					<s-switch id="settings-self-name-change" aria-label="允许用户自行修改玩家名"></s-switch>
				</div>

				<div class="auth-field-group">
					<s-text-field id="settings-self-name-interval" label="玩家名修改间隔">
						<div slot="text" id="settings-self-name-interval-error" role="alert" hidden></div>
					</s-text-field>
					<p class="field-hint">支持 7d、12h、30m 等写法，0 表示不限制</p>
				</div>

				<div class="switch-row">
					<div class="switch-copy">
						<span>允许与正版账号重名</span>
						<small>开启后，如果 Snowmelt 玩家占用了正版玩家的名字，可能导致正版用户无法登录服务器</small>
					</div>
					<s-switch id="settings-self-name-duplicate" aria-label="允许与正版账号重名"></s-switch>
				</div>

				<div class="switch-row">
					<div class="switch-copy"><span>允许用户提交账号删除请求</span></div>
					<s-switch id="settings-self-data-deletion" aria-label="允许用户提交账号删除请求"></s-switch>
				</div>
			</div>
		</section>
		`
				: ''
		}

		<s-divider class="section-divider"></s-divider>

		<section aria-labelledby="settings-smtp-title">
			<h2 class="section-title" id="settings-smtp-title">邮件服务</h2>
			<p class="section-desc">配置用于发送站点邮件的 SMTP 服务</p>

			<div class="form-stack">
				<s-text-field id="settings-smtp-host" label="SMTP 主机">
					<div slot="text" id="settings-smtp-host-error" role="alert" hidden></div>
				</s-text-field>

				<div class="setup-grid">
					<s-text-field id="settings-smtp-port" label="SMTP 端口">
						<div slot="text" id="settings-smtp-port-error" role="alert" hidden></div>
					</s-text-field>

					<div class="switch-row switch-row--compact">
						<div class="switch-copy"><span>使用 TLS 加密连接</span></div>
						<s-switch id="settings-smtp-tls" aria-label="使用 TLS 加密连接"></s-switch>
					</div>
				</div>

				<div class="auth-field-group">
					<s-text-field id="settings-smtp-username" label="SMTP 用户名">
						<div slot="text" id="settings-smtp-username-error" role="alert" hidden></div>
					</s-text-field>
					<p class="field-hint" id="settings-smtp-username-hint"></p>
				</div>

				<div class="auth-field-group">
					<s-text-field id="settings-smtp-password" label="SMTP 密码" type="password">
						<div slot="text" id="settings-smtp-password-error" role="alert" hidden></div>
					</s-text-field>
					<p class="field-hint" id="settings-smtp-password-hint"></p>
				</div>

				<s-text-field id="settings-from-name" label="发件人名称">
					<div slot="text" id="settings-from-name-error" role="alert" hidden></div>
				</s-text-field>

				<s-text-field id="settings-from-email" label="发件人邮箱">
					<div slot="text" id="settings-from-email-error" role="alert" hidden></div>
				</s-text-field>
			</div>
		</section>

		<s-divider class="section-divider"></s-divider>

		<section aria-labelledby="settings-fallback-title">
			<h2 class="section-title" id="settings-fallback-title">正版回退</h2>
			<p class="section-desc">决定正版玩家能否登录，以及正版玩家使用哪种 UUID 策略</p>

			<div class="form-stack">
				<div class="switch-row">
					<div class="switch-copy"><span>启用正版回退，允许正版玩家登录</span></div>
					<s-switch id="settings-fallback-enabled" aria-label="启用正版回退，允许正版玩家登录"></s-switch>
				</div>
			</div>

			<div id="settings-fallback-region" class="collapse-region is-collapsed" inert>
				<div class="collapse-region-inner">
					<div id="settings-fallback-settings" class="form-stack">
						<fieldset class="radio-fieldset">
							<legend>正版 UUID 策略</legend>
							<div class="choice-row">
								<s-radio-button name="settings-uuid-strategy" value="copy" aria-label="使用正版 UUID"></s-radio-button>
								<span class="choice-text">
									<span>使用正版 UUID</span>
									<small>正版玩家沿用 Mojang UUID，适合正版服</small>
								</span>
							</div>
							<div class="choice-row">
								<s-radio-button name="settings-uuid-strategy" value="offline" aria-label="按离线公式计算 UUID"></s-radio-button>
								<span class="choice-text">
									<span>按离线公式计算 UUID</span>
									<small>适合原离线服，不兼容正版玩家改名</small>
								</span>
							</div>
							<div class="choice-row">
								<s-radio-button name="settings-uuid-strategy" value="offline-remember" aria-label="按离线公式并记住映射"></s-radio-button>
								<span class="choice-text">
									<span>按离线公式并记住映射</span>
									<small>适合原离线服，并兼容正版玩家改名</small>
								</span>
							</div>
						</fieldset>

						<div class="auth-field-group">
							<s-text-field id="settings-mineskin-key" label="Mineskin API Key" type="password">
								<div slot="text" id="settings-mineskin-key-error" role="alert" hidden></div>
							</s-text-field>
							<p class="field-hint" id="settings-mineskin-key-hint">
								<span id="settings-mineskin-key-status"></span>获取地址：<a href="https://account.mineskin.org/keys" target="_blank" rel="noreferrer">account.mineskin.org/keys</a>
							</p>
						</div>
					</div>
				</div>
			</div>

			<div class="field settings-api-overrides" role="group" aria-labelledby="settings-api-overrides-label">
				<span class="field-label" id="settings-api-overrides-label">API 地址</span>
				<p class="field-hint">留空时使用官方地址，支持带路径前缀，例如 https://xx.example.com/path/</p>
				<div class="form-stack">
					<s-text-field id="settings-mojang-sessionserver-override" label="正版会话服务器地址" placeholder="https://sessionserver.mojang.com">
						<div slot="text" id="settings-mojang-sessionserver-override-error" role="alert" hidden></div>
					</s-text-field>

					<s-text-field id="settings-mojang-minecraft-services-override" label="Minecraft Services API 地址" placeholder="https://api.minecraftservices.com">
						<div slot="text" id="settings-mojang-minecraft-services-override-error" role="alert" hidden></div>
					</s-text-field>

					<s-text-field id="settings-mojang-api-override" label="Mojang 账号 API 地址" placeholder="https://api.mojang.com">
						<div slot="text" id="settings-mojang-api-override-error" role="alert" hidden></div>
					</s-text-field>

					<s-text-field id="settings-mineskin-api-override" label="Mineskin API 地址" placeholder="https://api.mineskin.org">
						<div slot="text" id="settings-mineskin-api-override-error" role="alert" hidden></div>
					</s-text-field>
				</div>
			</div>
		</section>

		${
			extended
				? /* html */ `
		<s-divider class="section-divider"></s-divider>

		<section aria-labelledby="settings-server-title">
			<h2 class="section-title" id="settings-server-title">服务端配置</h2>
			<p class="section-desc">该配置在服务启动时读取，保存后需要重启服务才会生效</p>

			<div class="form-stack">
				<div class="switch-row">
					<div class="switch-copy">
						<span>信任反向代理</span>
						<small>使用 Nginx 或 Caddy 等反向代理时开启</small>
					</div>
					<s-switch id="settings-trust-proxy" aria-label="信任反向代理"></s-switch>
				</div>
			</div>
		</section>
		`
				: ''
		}

		${
			options.database
				? /* html */ `
		<s-divider class="section-divider"></s-divider>

		<section aria-labelledby="settings-database-title">
			<h2 class="section-title" id="settings-database-title">数据库配置</h2>
			<p class="section-desc">修改后需要重启服务，请先确认新配置与当前数据库一致</p>

			<div class="form-stack">
				<s-text-field id="settings-pg-host" label="数据库主机">
					<div slot="text" id="settings-pg-host-error" role="alert" hidden></div>
				</s-text-field>

				<s-text-field id="settings-pg-port" label="数据库端口">
					<div slot="text" id="settings-pg-port-error" role="alert" hidden></div>
				</s-text-field>

				<s-text-field id="settings-pg-username" label="数据库用户名">
					<div slot="text" id="settings-pg-username-error" role="alert" hidden></div>
				</s-text-field>

				<div class="auth-field-group">
					<s-text-field id="settings-pg-password" label="数据库密码" type="password">
						<div slot="text" id="settings-pg-password-error" role="alert" hidden></div>
					</s-text-field>
					<p class="field-hint" id="settings-pg-password-hint"></p>
				</div>

				<s-text-field id="settings-pg-database" label="数据库名">
					<div slot="text" id="settings-pg-database-error" role="alert" hidden></div>
				</s-text-field>
			</div>
		</section>
		`
				: ''
		}
	`;
}
