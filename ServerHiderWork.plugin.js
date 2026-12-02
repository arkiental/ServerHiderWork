/**
 * @name ServerHiderWork
 * @author DevilBro (Work Profile mod by arkiental)
 * @authorId 278543574059057154
 * @version 6.3.4
 * @description ServerHider with a Work Profile: mark servers, folders, channels and DMs as "work", then flip Work Mode (account-panel button, global hotkey or right-click menu) to show only those and mute notifications from everything else. Based on DevilBro's ServerHider 6.3.4.
 * @invite Jx3TjNS
 * @website https://github.com/arkiental/ServerHiderWork
 * @source https://github.com/arkiental/ServerHiderWork
 */

module.exports = (_ => {
	const changeLog = {

	};

	return !window.BDFDB_Global || (!window.BDFDB_Global.loaded && !window.BDFDB_Global.started) ? class {
		constructor (meta) {for (let key in meta) this[key] = meta[key];}
		getName () {return this.name;}
		getAuthor () {return this.author;}
		getVersion () {return this.version;}
		getDescription () {return `The Library Plugin needed for ${this.name} is missing. Open the Plugin Settings to download it. \n\n${this.description}`;}

		downloadLibrary () {
			BdApi.Net.fetch("https://mwittrien.github.io/BetterDiscordAddons/Library/0BDFDB.plugin.js").then(r => {
				if (!r || r.status != 200) throw new Error();
				else return r.text();
			}).then(b => {
				if (!b) throw new Error();
				else return require("fs").writeFile(require("path").join(BdApi.Plugins.folder, "0BDFDB.plugin.js"), b, _ => BdApi.UI.showToast("Finished downloading BDFDB Library", {type: "success"}));
			}).catch(error => {
				BdApi.UI.alert("Error", "Could not download BDFDB Library Plugin. Try again later or download it manually from GitHub: https://mwittrien.github.io/downloader/?library");
			});
		}

		load () {
			if (!window.BDFDB_Global || !Array.isArray(window.BDFDB_Global.pluginQueue)) window.BDFDB_Global = Object.assign({}, window.BDFDB_Global, {pluginQueue: []});
			if (!window.BDFDB_Global.downloadModal) {
				window.BDFDB_Global.downloadModal = true;
				BdApi.UI.showConfirmationModal("Library Missing", `The Library Plugin needed for ${this.name} is missing. Please click "Download Now" to install it.`, {
					confirmText: "Download Now",
					cancelText: "Cancel",
					onCancel: _ => {delete window.BDFDB_Global.downloadModal;},
					onConfirm: _ => {
						delete window.BDFDB_Global.downloadModal;
						this.downloadLibrary();
					}
				});
			}
			if (!window.BDFDB_Global.pluginQueue.includes(this.name)) window.BDFDB_Global.pluginQueue.push(this.name);
		}
		start () {this.load();}
		stop () {}
		getSettingsPanel () {
			let template = document.createElement("template");
			template.innerHTML = `<div style="color: var(--text-strong); font-size: 16px; font-weight: 300; white-space: pre; line-height: 22px;">The Library Plugin needed for ${this.name} is missing.\nPlease click <a style="font-weight: 500;">Download Now</a> to install it.</div>`;
			template.content.firstElementChild.querySelector("a").addEventListener("click", this.downloadLibrary);
			return template.content.firstElementChild;
		}
	} : (([Plugin, BDFDB]) => {
		var _this;
		var hiddenEles = {}, workEles = {}, workMode = false, keybind = [];
		var channelCSSTimeout, rawGuildStates = null, rawPrivateChannelIds = [], filterVersion = 0;
		const filterCache = {};
		const getStore = name => BDFDB.LibraryStores[name] || BdApi.Webpack.getStore(name);
		const workButtons = new Set();
		const guildStateProxies = new WeakMap(), zeroedGuildStates = new WeakMap();

		const KEYBIND_ID = "SERVERHIDERWORK_TOGGLE";
		const CHANNEL_STYLE_ID = "ServerHiderWorkChannels";
		const CHANNEL_REFRESH_EVENTS = ["CONNECTION_OPEN", "GUILD_CREATE", "CHANNEL_CREATE", "CHANNEL_UPDATE", "CHANNEL_DELETE", "CHANNEL_SELECT", "THREAD_CREATE", "THREAD_LIST_SYNC", "GUILD_FEED_FETCH_SUCCESS"];
		const BRIEFCASE_PATH = "M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z";
		const ICON_ON = `<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="${BRIEFCASE_PATH}"/></svg>`;
		const ICON_OFF = `<svg width="20" height="20" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M3 8h18v12H3zM9 8V5h6v3"/></svg>`;

		const getList = (eles, type) => eles && Array.isArray(eles[type]) ? eles[type] : [];
		const getWorkChannels = _ => workEles && workEles.channels && typeof workEles.channels == "object" && !Array.isArray(workEles.channels) ? workEles.channels : {};
		const getFolderId = guildId => (BDFDB.GuildUtils.getFolder(guildId) || {}).folderId;

		const WorkToggleButtonComponent = class ServerHiderWorkToggle extends BdApi.React.Component {
			componentDidMount() {workButtons.add(this);}
			componentWillUnmount() {workButtons.delete(this);}
			render() {
				return BDFDB.ReactUtils.createElement("div", {
					className: "serverhiderwork-button",
					children: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.PanelButton, Object.assign({}, this.props, {
						tooltipText: workMode ? _this.labels.work_disable : _this.labels.work_enable,
						icon: iconProps => BDFDB.ReactUtils.createElement("div", {
							style: {
								"display": "flex",
								"width": "20px",
								"height": "20px",
								"color": workMode ? "var(--status-positive, #23a55a)" : "currentColor"
							},
							children: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SvgIcon, Object.assign({}, iconProps, {
								nativeClass: true,
								width: 20,
								height: 20,
								color: "currentColor",
								iconSVG: workMode ? ICON_ON : ICON_OFF
							}))
						}),
						onClick: _ => _this.toggleWorkMode()
					}))
				}, true);
			}
		};

		return class ServerHiderWork extends Plugin {
			onLoad () {
				_this = this;

				this.defaults = {
					general: {
						onlyHideInStream:	{value: false, 	description: "Only hide hidden Servers in Streamer Mode"},
						showWorkButton:		{value: true, 	description: "Show Work Mode button by Mute/Deafen"},
						leaveOnWorkMode:	{value: true, 	description: "Leave non-work server when Work Mode turns on"},
						muteInWorkMode:		{value: true, 	description: "Work Mode: mute notifications and pings from hidden servers/channels"},
						hideDMsInWorkMode:	{value: true, 	description: "Work Mode: only show DMs with people in the Work Profile"},
						showWorkToast:		{value: true, 	description: "Show a toast when Work Mode changes"}
					}
				};

				this.modulePatches = {
					before: [
						"QuickSwitcher"
					],
					after: [
						"Account"
					]
				};

				this.css = `
					.serverhiderwork-added .serverhiderwork-button {
						margin-right: 4px;
					}
				`;
			}

			onStart () {
				hiddenEles = BDFDB.DataUtils.load(this, "hidden") || {};
				workEles = BDFDB.DataUtils.load(this, "work") || {};
				workMode = !!(BDFDB.DataUtils.load(this, "workMode") || {}).enabled;
				keybind = BDFDB.DataUtils.load(this, "keybind");
				keybind = BDFDB.ArrayUtils.is(keybind) ? keybind : [];
				this.activateKeybind();

				BDFDB.PatchUtils.patch(this, BDFDB.LibraryModules.DispatchApiUtils, "dispatch", {after: e => {
					let type = e.methodArguments[0] && e.methodArguments[0].type;
					if (type == "STREAMER_MODE_UPDATE") BDFDB.DiscordUtils.rerenderAll(true);
					else if (workMode && CHANNEL_REFRESH_EVENTS.includes(type)) this.scheduleChannelCSS();
				}});

				BDFDB.PatchUtils.patch(this, BDFDB.LibraryModules.HistoryUtils, "transitionTo", {instead: e => {
					if (!e.methodArguments || !this.isNormalHidingActive()) return e.callOriginalMethod();
					if (typeof e.methodArguments[0] == "string" && e.methodArguments[0].startsWith("/channels/")) {
						let guildId = (e.methodArguments[0].split("/channels/")[1] || "").split("/")[0];
						if (guildId && ((hiddenEles.servers || []).includes(guildId) || (hiddenEles.folders || []).includes(getFolderId(guildId)))) return;
					}
					return e.callOriginalMethod();
				}});

				BDFDB.PatchUtils.patch(this, BDFDB.LibraryStores.SortedGuildStore, "getGuildFolderById", {after: e => {
					if (e.returnValue && this.isFilteringActive()) {
						let folder = Object.assign({}, e.returnValue);
						let folderId = folder.folderId || folder.id;
						folder.guildIds = [].concat(e.returnValue.guildIds).filter(n => !this.isGuildHidden(n, folderId));
						folder.hiddenGuildIds = [].concat(e.returnValue.guildIds).filter(n => this.isGuildHidden(n, folderId));
						return folder;
					}
				}});

				BDFDB.PatchUtils.patch(this, BDFDB.LibraryStores.SortedGuildStore, "getGuildsTree", {after: e => {
					if (!e.returnValue || !e.returnValue.root) return;
					if (!this.isFilteringActive()) return;
					let hiddenFolderIds = this.isNormalHidingActive() ? getList(hiddenEles, "folders") : [];

					e.returnValue.getRoots = BDFDB.TimeUtils.suppress((...args) => {
						let roots = [].concat(e.returnValue.root.children);

						for (let i in roots) if (roots[i]) {
							if (roots[i].type == "folder") {
								if (hiddenFolderIds.includes(roots[i].id)) roots[i] = null;
								else {
									let folderId = roots[i].id;
									let guilds = [].concat(roots[i].children.filter(guild => !this.isGuildHidden(guild.id, folderId)));
									if (guilds.length) roots[i] = Object.assign({}, roots[i], {
										children: guilds,
										hiddenGuildIds: [].concat(roots[i].children.filter(guild => this.isGuildHidden(guild.id, folderId)))
									});
									else roots[i] = null;
								}
							}
							else if (roots[i].type == "guild" && this.isGuildHidden(roots[i].id, null)) roots[i] = null;
						}

						return roots.filter(n => n);
					}, "Error in getRoots of Guild Tree!", this);
				}});

				// Ping badges of hidden servers read as 0. Uses a read-only overlay (Proxy) instead of
				// overwriting Discord's internal read states, so the real counts come back when un-hiding.
				const GuildReadStateStore = BDFDB.LibraryStores.GuildReadStateStore;
				BDFDB.PatchUtils.patch(this, GuildReadStateStore, "getMutableGuildStates", {after: e => {
					if (!e.returnValue || typeof e.returnValue != "object") return;
					rawGuildStates = e.returnValue;
					if (!this.isFilteringActive()) return;
					let proxy = guildStateProxies.get(e.returnValue);
					if (!proxy) {
						proxy = new Proxy(e.returnValue, {get: (target, key) => {
							let value = target[key];
							if (typeof key != "string" || !value || typeof value != "object" || !this.isFilteringActive() || !this.isGuildHidden(key)) return value;
							let zeroed = zeroedGuildStates.get(value);
							if (!zeroed) zeroedGuildStates.set(value, zeroed = Object.assign({}, value, {ncMentionCount: 0, mentionCount: 0, highImportanceMentionCount: 0, mentionCounts: {}}));
							return zeroed;
						}});
						guildStateProxies.set(e.returnValue, proxy);
					}
					return proxy;
				}});

				// Taskbar / tray badge: leave out pings and unreads of hidden servers while Work Mode mutes them.
				BDFDB.PatchUtils.patch(this, GuildReadStateStore, "getTotalMentionCount", {after: e => {
					if (!this.shouldMuteHidden() || typeof e.returnValue != "number" || !e.returnValue) return;
					if (!rawGuildStates) GuildReadStateStore.getMutableGuildStates();
					if (!rawGuildStates) return;
					let hidden = 0;
					for (let id in rawGuildStates) if (rawGuildStates[id] && this.isGuildHidden(id)) hidden += rawGuildStates[id].highImportanceMentionCount || 0;
					// getTotalMentionCount(true) already leaves out DMs
					if (e.methodArguments[0] !== true) hidden += this.getHiddenDMMentionCount();
					return Math.max(0, e.returnValue - hidden);
				}});
				// Ping count on the Home (Direct Messages) button
				BDFDB.PatchUtils.patch(this, GuildReadStateStore, "getPrivateChannelMentionCount", {after: e => {
					if (!this.shouldMuteHidden() || !this.isDMFilteringActive() || typeof e.returnValue != "number" || !e.returnValue) return;
					return Math.max(0, e.returnValue - this.getHiddenDMMentionCount());
				}});
				if (typeof GuildReadStateStore.getMutableUnreadGuilds == "function") BDFDB.PatchUtils.patch(this, GuildReadStateStore, "hasAnyUnread", {after: e => {
					if (!e.returnValue || !this.shouldMuteHidden()) return;
					let unread = GuildReadStateStore.getMutableUnreadGuilds();
					if (!unread || typeof unread[Symbol.iterator] != "function") return;
					for (let entry of unread) {
						let id = Array.isArray(entry) ? entry[0] : entry;
						if (BDFDB.LibraryStores.GuildStore.getGuild(id)) {
							if (!this.isGuildHidden(id)) return true;
						}
						else if (!this.isDMFilteringActive() || (getStore("PrivateChannelReadStateStore").getUnreadPrivateChannelIds() || []).length) return true;
					}
					return false;
				}});

				// DM list: Discord renders it from getPrivateChannelIds(). Filtered result is cached so its identity
				// only changes when the input or the Work Profile changes (React relies on stable store snapshots).
				const PrivateChannelSortStore = getStore("PrivateChannelSortStore");
				if (PrivateChannelSortStore) BDFDB.PatchUtils.patch(this, PrivateChannelSortStore, "getPrivateChannelIds", {after: e => {
					if (!Array.isArray(e.returnValue)) return;
					rawPrivateChannelIds = e.returnValue;
					if (!this.isDMFilteringActive()) return;
					return this.cachedFilter("privateChannelIds", e.returnValue, id => !this.isPrivateChannelHidden(id));
				}});
				// Unread DM icons at the top of the server list
				const PrivateChannelReadStateStore = getStore("PrivateChannelReadStateStore");
				if (PrivateChannelReadStateStore) BDFDB.PatchUtils.patch(this, PrivateChannelReadStateStore, "getUnreadPrivateChannelIds", {after: e => {
					if (!Array.isArray(e.returnValue) || !this.isDMFilteringActive()) return;
					return this.cachedFilter("unreadPrivateChannelIds", e.returnValue, id => !this.isPrivateChannelHidden(id));
				}});

				// Desktop notifications + ping sounds: Discord asks this function whether a message should notify at all.
				let [notifyModule, notifyKey] = this.findShouldNotify();
				if (notifyModule) BDFDB.PatchUtils.patch(this, notifyModule, notifyKey, {instead: e => {
					if (e.methodArguments && this.shouldSilenceChannel(e.methodArguments[1])) return false;
					return e.callOriginalMethod();
				}});
				else BDFDB.LogUtils.warn("Could not find Discord's shouldNotify function, only the showNotification filter is active", this);
				// Backstop for every other notification type that carries a server/channel (stage, events, ...).
				if (BDFDB.LibraryModules.DesktopNotificationUtils) BDFDB.PatchUtils.patch(this, BDFDB.LibraryModules.DesktopNotificationUtils, "showNotification", {instead: e => {
					let props = e.methodArguments && e.methodArguments[3] || {};
					if ((props.channel_id || props.guild_id) && this.shouldSilenceChannel(props.channel_id, props.guild_id)) return Promise.resolve(null);
					return e.callOriginalMethod();
				}});

				this.updateChannelCSS();
				BDFDB.DiscordUtils.rerenderAll();
			}

			onStop () {
				BDFDB.TimeUtils.clear(channelCSSTimeout);
				BDFDB.ListenerUtils.removeGlobal(this);
				BDFDB.DOMUtils.removeLocalStyle(CHANNEL_STYLE_ID);
				BDFDB.DiscordUtils.rerenderAll();
			}

			onSettingsClosed () {
				if (this.SettingsUpdated) {
					delete this.SettingsUpdated;
					this.emitReadStateChange();
					BDFDB.DiscordUtils.rerenderAll(true);
				}
			}

			getSettingsPanel (collapseStates = {}) {
				let settingsPanel;
				return settingsPanel = BDFDB.PluginUtils.createSettingsPanel(this, {
					collapseStates: collapseStates,
					children: _ => {
						let settingsItems = [];

						for (let key in this.defaults.general) settingsItems.push(BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SettingsSaveItem, {
							type: "Switch",
							plugin: this,
							keys: ["general", key],
							label: this.defaults.general[key].description,
							value: this.settings.general[key]
						}));

						settingsItems.push(BDFDB.ReactUtils.createElement("div", {
							className: BDFDB.disCN.settingsrowcontainer,
							children: BDFDB.ReactUtils.createElement("div", {
								className: BDFDB.disCN.settingsrowlabel,
								children: [
									BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SettingsLabel, {
										label: "Work Mode hotkey (global)"
									}),
									BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.Flex.Child, {
										className: BDFDB.disCNS.settingsrowcontrol + BDFDB.disCN.flexchild,
										grow: 0,
										wrap: true,
										children: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.KeybindRecorder, {
											value: !keybind ? [] : keybind,
											reset: true,
											onChange: value => {
												keybind = value;
												BDFDB.DataUtils.save(keybind, this, "keybind");
												this.activateKeybind();
											}
										})
									})
								]
							})
						}));

						settingsItems.push(BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SettingsItem, {
							type: "Button",
							color: BDFDB.LibraryComponents.Button.Colors.BRAND,
							label: "Work servers and folders",
							onClick: _ => this.showHideModal("work"),
							children: this.labels.work_manage
						}));

						settingsItems.push(BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SettingsItem, {
							type: "Button",
							color: BDFDB.LibraryComponents.Button.Colors.RED,
							label: "Clear Work Profile",
							onClick: _ => {
								BDFDB.ModalUtils.confirm(this, "Are you sure you want to clear your Work Profile?", _ => {
									workEles = {};
									BDFDB.DataUtils.save(workEles, this, "work");
									this.setWorkMode(false, true);
								});
							},
							children: BDFDB.LanguageUtils.LanguageStrings.RESET
						}));

						settingsItems.push(BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SettingsItem, {
							type: "Button",
							color: BDFDB.LibraryComponents.Button.Colors.RED,
							label: "Unhide all Servers/Folders",
							onClick: _ => {
								BDFDB.ModalUtils.confirm(this, "Are you sure you want to unhide all Servers and Folders?", _ => {
									hiddenEles = {};
									BDFDB.DataUtils.save(hiddenEles, this, "hidden");
									BDFDB.DiscordUtils.rerenderAll(true);
								});
							},
							children: BDFDB.LanguageUtils.LanguageStrings.RESET
						}));

						return settingsItems;
					}
				});
			}

			// ---------- visibility rules ----------

			isNormalHidingActive () {
				return !(this.settings.general.onlyHideInStream && !BDFDB.LibraryStores.StreamerModeStore.enabled);
			}

			isFilteringActive () {
				return workMode || this.isNormalHidingActive() && (getList(hiddenEles, "servers").length > 0 || getList(hiddenEles, "folders").length > 0);
			}

			hasWorkProfile () {
				return getList(workEles, "servers").length > 0 || getList(workEles, "folders").length > 0 || Object.keys(getWorkChannels()).length > 0 || getList(workEles, "users").length > 0 || getList(workEles, "groupDMs").length > 0;
			}

			isDMFilteringActive () {
				return workMode && this.settings.general.hideDMsInWorkMode;
			}

			// DMs: allowed if the other person is in the Work Profile. Group DMs: allowed if the group itself was added.
			isWorkPrivateChannel (channel) {
				if (!channel) return true;
				if (channel.type == BDFDB.DiscordConstants.ChannelTypes.GROUP_DM) return getList(workEles, "groupDMs").includes(channel.id);
				let recipientId = typeof channel.getRecipientId == "function" ? channel.getRecipientId() : (channel.recipients || [])[0];
				return !!recipientId && getList(workEles, "users").includes(recipientId);
			}

			isPrivateChannelHidden (channelOrId) {
				if (!this.isDMFilteringActive()) return false;
				let channel = typeof channelOrId == "string" ? BDFDB.LibraryStores.ChannelStore.getChannel(channelOrId) : channelOrId;
				if (!channel || channel.guild_id) return false;
				let types = BDFDB.DiscordConstants.ChannelTypes;
				if (channel.type != types.DM && channel.type != types.GROUP_DM) return false;
				return !this.isWorkPrivateChannel(channel);
			}

			getHiddenDMMentionCount () {
				if (!this.isDMFilteringActive()) return 0;
				let GuildReadStateStore = BDFDB.LibraryStores.GuildReadStateStore, count = 0;
				if (!rawPrivateChannelIds.length) getStore("PrivateChannelSortStore").getPrivateChannelIds();
				for (let id of rawPrivateChannelIds) if (this.isPrivateChannelHidden(id)) count += GuildReadStateStore.getMentionCountForPrivateChannel(id) || 0;
				return count;
			}

			cachedFilter (name, input, filter) {
				let cache = filterCache[name];
				if (cache && cache.input === input && cache.version === filterVersion) return cache.output;
				let output = input.filter(filter);
				filterCache[name] = {input, output, version: filterVersion};
				return output;
			}

			isWorkGuild (guildId, folderId) {
				if (folderId === undefined) folderId = getFolderId(guildId);
				if (getList(workEles, "servers").includes(guildId)) return true;
				if (folderId && getList(workEles, "folders").includes(folderId)) return true;
				return Object.values(getWorkChannels()).includes(guildId);
			}

			isGuildHidden (guildId, folderId) {
				if (!guildId || !BDFDB.LibraryStores.GuildStore.getGuild(guildId)) return false;
				if (folderId === undefined) folderId = getFolderId(guildId);
				if (this.isNormalHidingActive() && (getList(hiddenEles, "servers").includes(guildId) || folderId && getList(hiddenEles, "folders").includes(folderId))) return true;
				if (workMode && !this.isWorkGuild(guildId, folderId)) return true;
				return false;
			}

			shouldMuteHidden () {
				return workMode && this.settings.general.muteInWorkMode;
			}

			// true = this channel/server/DM is hidden in Work Mode, so its notifications should be dropped
			shouldSilenceChannel (channelId, guildId) {
				if (!this.shouldMuteHidden()) return false;
				let channel = channelId ? BDFDB.LibraryStores.ChannelStore.getChannel(channelId) : null;
				guildId = channel && channel.guild_id || guildId;
				if (!guildId) return !!channel && this.isPrivateChannelHidden(channel);
				if (this.isGuildHidden(guildId)) return true;
				return !!channel && this.isChannelHiddenByWork(channel);
			}

			findShouldNotify () {
				const isTarget = f => {
					try {
						if (typeof f != "function") return false;
						let source = Function.prototype.toString.call(typeof f.__originalFunction == "function" ? f.__originalFunction : f);
						return source.includes("SUPPRESS_NOTIFICATIONS") && source.includes("isMessageRequest") && source.includes("isBlockedOrIgnoredForMessage");
					}
					catch (err) {return false;}
				};
				let key = null;
				let module = BdApi.Webpack.getModule(m => {
					if (!m || typeof m != "object") return false;
					try {for (let k of Object.keys(m)) if (isTarget(m[k])) {key = k; return true;}}
					catch (err) {}
					return false;
				});
				return module && key ? [module, key] : [null, null];
			}

			emitReadStateChange () {
				filterVersion++;
				for (let name of ["GuildReadStateStore", "PrivateChannelSortStore", "PrivateChannelReadStateStore"]) {
					try {getStore(name).emitChange();}
					catch (err) {}
				}
			}

			// A channel stays visible in Work Mode if its server has no work channels marked,
			// if it (or its category / parent channel) is marked, or if it is a category containing a marked channel.
			isChannelHiddenByWork (channel) {
				if (!workMode || !channel || !channel.guild_id) return false;
				let workChannels = getWorkChannels();
				if (!Object.values(workChannels).includes(channel.guild_id)) return false;
				return !this.isWorkChannelVisible(channel, workChannels);
			}

			isWorkChannelVisible (channel, workChannels, depth = 0) {
				if (!channel || depth > 3) return false;
				if (workChannels[channel.id]) return true;
				if (channel.parent_id) {
					if (workChannels[channel.parent_id]) return true;
					let parent = BDFDB.LibraryStores.ChannelStore.getChannel(channel.parent_id);
					if (parent && parent.type != BDFDB.DiscordConstants.ChannelTypes.GUILD_CATEGORY && this.isWorkChannelVisible(parent, workChannels, depth + 1)) return true;
				}
				if (channel.type == BDFDB.DiscordConstants.ChannelTypes.GUILD_CATEGORY) return Object.keys(workChannels).some(id => {
					let child = BDFDB.LibraryStores.ChannelStore.getChannel(id);
					return child && child.parent_id == channel.id;
				});
				return false;
			}

			getGuildChannelIds (guildId) {
				let ids = [];
				let grouped = BDFDB.LibraryStores.GuildChannelStore.getChannels(guildId) || {};
				for (let key in grouped) if (Array.isArray(grouped[key])) for (let entry of grouped[key]) if (entry && entry.channel) ids.push(entry.channel.id);
				let threads = BDFDB.LibraryStores.ActiveThreadsStore && BDFDB.LibraryStores.ActiveThreadsStore.getThreadsForGuild(guildId) || {};
				for (let parentId in threads) for (let threadId in threads[parentId]) ids.push(threadId);
				return [...new Set(ids)];
			}

			scheduleChannelCSS () {
				BDFDB.TimeUtils.clear(channelCSSTimeout);
				channelCSSTimeout = BDFDB.TimeUtils.timeout(_ => this.updateChannelCSS(), 300);
			}

			updateChannelCSS () {
				let workChannels = getWorkChannels();
				let guildIds = [...new Set(Object.values(workChannels))];
				if (!workMode || !guildIds.length) return BDFDB.DOMUtils.removeLocalStyle(CHANNEL_STYLE_ID);
				let hiddenIds = [];
				for (let guildId of guildIds) for (let id of this.getGuildChannelIds(guildId)) {
					let channel = BDFDB.LibraryStores.ChannelStore.getChannel(id);
					if (channel && !this.isWorkChannelVisible(channel, workChannels)) hiddenIds.push(id);
				}
				if (!hiddenIds.length) return BDFDB.DOMUtils.removeLocalStyle(CHANNEL_STYLE_ID);
				BDFDB.DOMUtils.appendLocalStyle(CHANNEL_STYLE_ID, hiddenIds.map(id => `li:has(> * > [data-list-item-id="channels___${id}"]), li:has(> * > * > [data-list-item-id="channels___${id}"]), li:has(> * > * > * > [data-list-item-id="channels___${id}"])`).join(", ") + ` {display: none !important;}`);
			}

			// ---------- work mode ----------

			activateKeybind () {
				if (keybind && keybind.length) BDFDB.ListenerUtils.addGlobal(this, KEYBIND_ID, keybind, _ => this.toggleWorkMode());
				else BDFDB.ListenerUtils.removeGlobal(this, KEYBIND_ID);
			}

			toggleWorkMode () {
				this.setWorkMode(!workMode);
			}

			setWorkMode (enabled, silent) {
				enabled = !!enabled;
				if (enabled && !this.hasWorkProfile()) {
					BDFDB.NotificationUtils.toast(this.labels.work_empty, {type: "warning", timeout: 6000});
					enabled = false;
				}
				let changed = workMode != enabled;
				workMode = enabled;
				BDFDB.DataUtils.save({enabled: workMode}, this, "workMode");
				if (workMode && this.settings.general.leaveOnWorkMode) {
					let guildId = BDFDB.LibraryStores.SelectedGuildStore.getGuildId();
					let channelId = getStore("SelectedChannelStore").getChannelId();
					if (guildId && this.isGuildHidden(guildId) || !guildId && channelId && this.isPrivateChannelHidden(channelId)) BDFDB.LibraryModules.HistoryUtils.transitionTo("/channels/@me");
				}
				this.updateChannelCSS();
				this.emitReadStateChange();
				for (let button of workButtons) BDFDB.ReactUtils.forceUpdate(button);
				BDFDB.DiscordUtils.rerenderAll(true);
				if (changed && !silent && this.settings.general.showWorkToast) BDFDB.NotificationUtils.toast(workMode ? this.labels.work_toast_on : this.labels.work_toast_off, {type: workMode ? "success" : "info", timeout: 2500});
			}

			refreshWork () {
				BDFDB.DataUtils.save(workEles, this, "work");
				if (workMode && !this.hasWorkProfile()) return this.setWorkMode(false, true);
				this.updateChannelCSS();
				this.emitReadStateChange();
				BDFDB.DiscordUtils.rerenderAll(true);
			}

			setWorkItem (type, id, include) {
				if (!id) return;
				let array = [].concat(getList(workEles, type)).filter(n => n != id);
				if (include) array.push(id);
				workEles = Object.assign({}, workEles, {[type]: array});
				this.refreshWork();
			}

			setWorkChannel (channel, include) {
				if (!channel || !channel.guild_id) return;
				let channels = Object.assign({}, getWorkChannels());
				if (include) channels[channel.id] = channel.guild_id;
				else delete channels[channel.id];
				workEles = Object.assign({}, workEles, {channels});
				this.refreshWork();
			}

			// ---------- UI ----------

			processAccount (e) {
				if (!this.settings.general.showWorkButton) return;
				let insertButton = returnvalue => {
					let accountinfo = BDFDB.ReactUtils.findChild(returnvalue, {props: [["className", BDFDB.disCN.accountinfo]]});
					if (!accountinfo) return;
					let buttons = BDFDB.ReactUtils.findChild(returnvalue, {props: [["className", BDFDB.disCN.accountinfobuttons]]});
					if (buttons) {
						accountinfo.props.className = BDFDB.DOMUtils.formatClassName(accountinfo.props.className, "serverhiderwork-added");
						buttons.props.children = [].concat(buttons.props.children);
						buttons.props.children.unshift(BDFDB.ReactUtils.createElement(WorkToggleButtonComponent, {}));
					}
					else {
						let [children, index] = BDFDB.ReactUtils.findParent(returnvalue, {name: "AccountButtons"});
						if (index > -1) {
							accountinfo.props.className = BDFDB.DOMUtils.formatClassName(accountinfo.props.className, "serverhiderwork-added");
							children.splice(index, 0, BDFDB.ReactUtils.createElement("div", {
								className: BDFDB.disCN.accountinfobuttons,
								children: BDFDB.ReactUtils.createElement(WorkToggleButtonComponent, {})
							}));
						}
					}
				};
				if (e.returnvalue.props.children && e.returnvalue.props.children[0] && e.returnvalue.props.children[0].props && typeof e.returnvalue.props.children[0].props.children == "function") {
					let childrenRender = e.returnvalue.props.children[0].props.children;
					e.returnvalue.props.children[0].props.children = BDFDB.TimeUtils.suppress((...args) => {
						let renderedChildren = childrenRender(...args);
						insertButton(renderedChildren);
						return renderedChildren;
					}, "Error in Children Render in Account!", this);
				}
				else if (typeof e.returnvalue.props.children == "function") {
					let childrenRender = e.returnvalue.props.children;
					e.returnvalue.props.children = BDFDB.TimeUtils.suppress((...args) => {
						let renderedChildren = childrenRender(...args);
						insertButton(renderedChildren);
						return renderedChildren;
					}, "Error in Children Render in Account!", this);
				}
				else insertButton(e.returnvalue.props.children);
			}

			createWorkModeItem () {
				return BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
					label: workMode ? this.labels.work_disable : this.labels.work_enable,
					id: BDFDB.ContextMenuUtils.createItemId(this.name, "toggle-workmode"),
					action: _ => this.toggleWorkMode()
				});
			}

			onGuildContextMenu (e) {
				if (document.querySelector(BDFDB.dotCN.modalwrapper) || !BDFDB.DOMUtils.getParent(BDFDB.dotCN.guilds, e.instance.props.target)) return;
				let guild = e.instance.props.guild, folderId = e.instance.props.folderId;
				let isWork = guild ? getList(workEles, "servers").includes(guild.id) : folderId ? getList(workEles, "folders").includes(folderId) : false;
				let [children, index] = BDFDB.ContextMenuUtils.findItem(e.returnvalue, {id: "devmode-copy-id", group: true});
				children.splice(index > -1 ? index : children.length, 0, BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuGroup, {
					children: [
						BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
							label: this.labels.context_serverhider,
							id: BDFDB.ContextMenuUtils.createItemId(this.name, "submenu-hide"),
							children: [
								BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuGroup, {
									children: [
										BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
											label: this.labels.submenu_openhidemenu,
											id: BDFDB.ContextMenuUtils.createItemId(this.name, "openmenu"),
											action: _ => this.showHideModal("hide")
										}),
										!guild && !folderId ? null : BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
											label: guild ? this.labels.submenu_hideserver : this.labels.submenu_hidefolder,
											id: BDFDB.ContextMenuUtils.createItemId(this.name, "hide"),
											action: _ => {
												if (guild) this.setHiddenItem("servers", guild.id, !getList(hiddenEles, "servers").includes(guild.id));
												else this.setHiddenItem("folders", folderId, !getList(hiddenEles, "folders").includes(folderId));
											}
										})
									].filter(n => n)
								}),
								BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuGroup, {
									children: [
										this.createWorkModeItem(),
										!guild && !folderId ? null : BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
											label: guild ? (isWork ? this.labels.work_remove_server : this.labels.work_add_server) : (isWork ? this.labels.work_remove_folder : this.labels.work_add_folder),
											id: BDFDB.ContextMenuUtils.createItemId(this.name, "work-item"),
											action: _ => {
												if (guild) this.setWorkItem("servers", guild.id, !isWork);
												else this.setWorkItem("folders", folderId, !isWork);
											}
										}),
										BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
											label: this.labels.work_manage,
											id: BDFDB.ContextMenuUtils.createItemId(this.name, "work-manage"),
											action: _ => this.showHideModal("work")
										})
									].filter(n => n)
								})
							]
						})
					]
				}));
			}

			onChannelContextMenu (e) {
				let channel = e.instance.props.channel;
				if (!channel || !channel.guild_id || document.querySelector(BDFDB.dotCN.modalwrapper)) return;
				let isCategory = channel.type == BDFDB.DiscordConstants.ChannelTypes.GUILD_CATEGORY;
				let isWork = !!getWorkChannels()[channel.id];
				let [children, index] = BDFDB.ContextMenuUtils.findItem(e.returnvalue, {id: "devmode-copy-id", group: true});
				children.splice(index > -1 ? index : children.length, 0, BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuGroup, {
					children: BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
						label: this.labels.work_profile,
						id: BDFDB.ContextMenuUtils.createItemId(this.name, "submenu-work"),
						children: BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuGroup, {
							children: [
								BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
									label: isCategory ? (isWork ? this.labels.work_remove_category : this.labels.work_add_category) : (isWork ? this.labels.work_remove_channel : this.labels.work_add_channel),
									id: BDFDB.ContextMenuUtils.createItemId(this.name, "work-channel"),
									action: _ => this.setWorkChannel(channel, !isWork)
								}),
								this.createWorkModeItem()
							]
						})
					})
				}));
			}

			onUserContextMenu (e) {
				let user = e.instance.props.user;
				let me = getStore("UserStore").getCurrentUser();
				if (!user || me && user.id == me.id || document.querySelector(BDFDB.dotCN.modalwrapper)) return;
				let isWork = getList(workEles, "users").includes(user.id);
				this.insertWorkSubmenu(e, BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
					label: isWork ? this.labels.work_remove_user : this.labels.work_add_user,
					id: BDFDB.ContextMenuUtils.createItemId(this.name, "work-user"),
					action: _ => this.setWorkItem("users", user.id, !isWork)
				}));
			}

			onGroupDMContextMenu (e) {
				let channel = e.instance.props.channel;
				if (!channel || document.querySelector(BDFDB.dotCN.modalwrapper)) return;
				let isWork = getList(workEles, "groupDMs").includes(channel.id);
				this.insertWorkSubmenu(e, BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
					label: isWork ? this.labels.work_remove_groupdm : this.labels.work_add_groupdm,
					id: BDFDB.ContextMenuUtils.createItemId(this.name, "work-groupdm"),
					action: _ => this.setWorkItem("groupDMs", channel.id, !isWork)
				}));
			}

			insertWorkSubmenu (e, item) {
				let [children, index] = BDFDB.ContextMenuUtils.findItem(e.returnvalue, {id: "devmode-copy-id", group: true});
				children.splice(index > -1 ? index : children.length, 0, BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuGroup, {
					children: BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuItem, {
						label: this.labels.work_profile,
						id: BDFDB.ContextMenuUtils.createItemId(this.name, "submenu-work"),
						children: BDFDB.ContextMenuUtils.createItem(BDFDB.LibraryComponents.MenuItems.MenuGroup, {
							children: [item, this.createWorkModeItem()]
						})
					})
				}));
			}

			processQuickSwitcher (e) {
				if (!this.isFilteringActive()) return;
				e.instance.props.results = [].concat(e.instance.props.results).filter(n => {
					if (!n || !n.record) return true;
					if (this.isDMFilteringActive()) {
						if (n.type == "USER" && n.record.id && !getList(workEles, "users").includes(n.record.id)) return false;
						if (!n.record.guild_id && n.record.id && this.isPrivateChannelHidden(n.record.id)) return false;
					}
					if (n.type == "GUILD" && n.record.id && this.isGuildHidden(n.record.id)) return false;
					if (n.record.guild_id && this.isGuildHidden(n.record.guild_id)) return false;
					if (n.record.guild_id && this.isChannelHiddenByWork(n.record)) return false;
					return true;
				});
			}

			showHideModal (mode = "hide") {
				let isWorkModal = mode == "work";
				let switchInstances = {};

				let guilds = BDFDB.LibraryStores.SortedGuildStore.getGuildFolders().map(n => n.guildIds).flat(10).map(guildId => BDFDB.LibraryStores.GuildStore.getGuild(guildId)).filter(n => n);
				let folders = BDFDB.LibraryStores.SortedGuildStore.getGuildFolders().filter(n => n.folderId);
				let foldersAdded = [];

				// Switch "on" means: visible (hide modal) / part of the Work Profile (work modal)
				let isOn = (type, id) => isWorkModal ? getList(workEles, type).includes(id) : !getList(hiddenEles, type).includes(id);
				let setOn = (type, id, value) => isWorkModal ? this.setWorkItem(type, id, value) : this.setHiddenItem(type, id, !value);

				BDFDB.ModalUtils.open(this, {
					size: "MEDIUM",
					header: isWorkModal ? this.labels.work_modal_header : this.labels.modal_header,
					subHeader: isWorkModal ? this.labels.work_modal_subheader : "",
					contentClassName: BDFDB.disCN.listscroller,
					children: guilds.map((guild, i) => {
						let folder = folders.find(folder => folder.guildIds.includes(guild.id));
						let firstGuildInFolder = folder && !foldersAdded.includes(folder.folderId);
						if (firstGuildInFolder) foldersAdded.push(folder.folderId);
						return [
							firstGuildInFolder ? [
								!(folders.indexOf(folder) == 0 && i == 0) && BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.FormDivider, {
									className: BDFDB.disCNS.margintop4 + BDFDB.disCN.marginbottom4
								}),
								BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.ListRow, {
									prefix: BDFDB.ReactUtils.createElement("div", {
										className: BDFDB.disCN.listavatar,
										children: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.Clickable, {
											className: BDFDB.disCN.guildfoldericonwrapper,
											children: BDFDB.ReactUtils.createElement("div", {
												className: BDFDB.disCN.guildfoldericon,
												children: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SvgIcon, {
													name: BDFDB.LibraryComponents.SvgIcon.Names.FOLDER,
													color: BDFDB.ColorUtils.convert(folder.folderColor, "RGB") || "var(--bdfdb-blurple)"
												})
											})
										})
									}),
									label: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.TextScroller, {
										children: folder.folderName || `${BDFDB.LanguageUtils.LanguageStrings.FOLDER} #${folders.indexOf(folder) + 1}`
									}),
									suffix: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.Switch, {
										ref: instance => {if (instance) switchInstances["folder_" + folder.folderId] = instance;},
										value: isOn("folders", folder.folderId),
										onChange: value => setOn("folders", folder.folderId, value)
									})
								})
							] : null,
							(i > 0 || folder) && BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.FormDivider, {
								className: BDFDB.disCNS.margintop4 + BDFDB.disCN.marginbottom4
							}),
							BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.ListRow, {
								prefix: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.GuildIcon, {
									className: BDFDB.DOMUtils.formatClassName(BDFDB.disCN.listavatar, folder && BDFDB.disCN.marginleft8),
									guild: guild,
									size: BDFDB.LibraryComponents.GuildIcon.Sizes.MEDIUM
								}),
								label: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.TextScroller, {
									children: guild.name
								}),
								suffix: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.Switch, {
									ref: instance => {if (instance) switchInstances[guild.id] = instance;},
									value: isOn("servers", guild.id),
									onChange: value => setOn("servers", guild.id, value)
								})
							})
						];
					}).flat(10).filter(n => n),
					buttons: [{
						contents: BDFDB.LanguageUtils.LanguageStrings.OKAY,
						color: "BRAND",
						close: true
					}, {
						contents: BDFDB.LanguageUtils.LanguageStrings.ALL,
						color: "TRANSPARENT",
						look: "LINK",
						onClick: (modal, instance) => {
							if (!guilds.length) return;
							let turnOn = !isOn("servers", guilds[0].id);
							let guildIds = guilds.map(n => n.id), folderIds = folders.map(n => n.folderId);
							if (isWorkModal) {
								workEles = Object.assign({}, workEles, {servers: turnOn ? guildIds : [], folders: turnOn ? folderIds : []});
								this.refreshWork();
							}
							else {
								hiddenEles = {servers: turnOn ? [] : guildIds, folders: turnOn ? [] : folderIds};
								BDFDB.DataUtils.save(hiddenEles, this, "hidden");
								BDFDB.DiscordUtils.rerenderAll(true);
							}
							for (let i in switchInstances) switchInstances[i].props.value = turnOn;
							BDFDB.ReactUtils.forceUpdate(BDFDB.ObjectUtils.toArray(switchInstances));
						}
					}]
				});
			}

			setHiddenItem (type, id, hide) {
				if (!id) return;
				let array = [].concat(getList(hiddenEles, type)).filter(n => n != id);
				if (hide) array.push(id);
				hiddenEles = Object.assign({}, hiddenEles, {[type]: array});
				BDFDB.DataUtils.save(hiddenEles, this, "hidden");
				BDFDB.DiscordUtils.rerenderAll(true);
			}

			setLabelsByLanguage () {
				return Object.assign({}, this.getHiderLabels(), {
					work_profile:					"Work Profile",
					work_enable:					"Turn Work Mode On",
					work_disable:					"Turn Work Mode Off",
					work_manage:					"Manage Work Profile",
					work_modal_header:				"Managing Work Profile",
					work_modal_subheader:			"Switched on = shown while Work Mode is on",
					work_add_server:				"Add Server to Work Profile",
					work_remove_server:				"Remove Server from Work Profile",
					work_add_folder:				"Add Folder to Work Profile",
					work_remove_folder:				"Remove Folder from Work Profile",
					work_add_channel:				"Add Channel to Work Profile",
					work_remove_channel:			"Remove Channel from Work Profile",
					work_add_category:				"Add Category to Work Profile",
					work_remove_category:			"Remove Category from Work Profile",
					work_add_user:					"Add User to Work Profile",
					work_remove_user:				"Remove User from Work Profile",
					work_add_groupdm:				"Add Group DM to Work Profile",
					work_remove_groupdm:			"Remove Group DM from Work Profile",
					work_toast_on:					"Work Mode on: showing only work servers and DMs",
					work_toast_off:					"Work Mode off: showing all servers",
					work_empty:						"Your Work Profile is empty. Right-click a server, folder, channel or user and add it to the Work Profile first."
				});
			}

			getHiderLabels () {
				switch (BDFDB.LanguageUtils.getLanguage().id) {
					case "bg":		// Bulgarian
						return {
							context_serverhider:					"Видимост на сървъра",
							modal_header:						"Управление на сървърния списък",
							submenu_hidefolder:					"Скриване на папката",
							submenu_hideserver:					"Скриване на сървъра",
							submenu_openhidemenu:					"Управление на сървърния списък"
						};
					case "da":		// Danish
						return {
							context_serverhider:					"Server synlighed",
							modal_header:						"Administration af serverliste",
							submenu_hidefolder:					"Skjul mappe",
							submenu_hideserver:					"Skjul server",
							submenu_openhidemenu:					"Administrer serverliste"
						};
					case "de":		// German
						return {
							context_serverhider:					"Serversichtbarkeit",
							modal_header:						"Serverlistenverwaltung",
							submenu_hidefolder:					"Ordner ausblenden",
							submenu_hideserver:					"Server ausblenden",
							submenu_openhidemenu:					"Serverliste verwalten"
						};
					case "el":		// Greek
						return {
							context_serverhider:					"Ορατότητα διακομιστή",
							modal_header:						"Διαχείριση λίστας διακομιστών",
							submenu_hidefolder:					"Απόκρυψη φακέλου",
							submenu_hideserver:					"Απόκρυψη διακομιστή",
							submenu_openhidemenu:					"Διαχείριση λίστας διακομιστών"
						};
					case "es":		// Spanish
						return {
							context_serverhider:					"Visibilidad del servidor",
							modal_header:						"Gestión de la lista de servidores",
							submenu_hidefolder:					"Ocultar carpeta",
							submenu_hideserver:					"Ocultar servidor",
							submenu_openhidemenu:					"Administrar lista de servidores"
						};
					case "fi":		// Finnish
						return {
							context_serverhider:					"Palvelimen näkyvyys",
							modal_header:						"Palvelinluettelon hallinta",
							submenu_hidefolder:					"Piilota kansio",
							submenu_hideserver:					"Piilota palvelin",
							submenu_openhidemenu:					"Hallitse palvelinluetteloa"
						};
					case "fr":		// French
						return {
							context_serverhider:					"Visibilité du serveur",
							modal_header:						"Gestion de la liste des serveurs",
							submenu_hidefolder:					"Masquer le dossier",
							submenu_hideserver:					"Masquer le serveur",
							submenu_openhidemenu:					"Gérer la liste des serveurs"
						};
					case "hr":		// Croatian
						return {
							context_serverhider:					"Vidljivost poslužitelja",
							modal_header:						"Upravljanje popisom poslužitelja",
							submenu_hidefolder:					"Sakrij mapu",
							submenu_hideserver:					"Sakrij poslužitelj",
							submenu_openhidemenu:					"Upravljanje popisom poslužitelja"
						};
					case "hu":		// Hungarian
						return {
							context_serverhider:					"Szerver láthatósága",
							modal_header:						"Szerverlista kezelése",
							submenu_hidefolder:					"Mappa elrejtése",
							submenu_hideserver:					"Szerver elrejtése",
							submenu_openhidemenu:					"Szerverlista kezelése"
						};
					case "it":		// Italian
						return {
							context_serverhider:					"Visibilità del server",
							modal_header:						"Gestione dell'elenco dei server",
							submenu_hidefolder:					"Nascondi cartella",
							submenu_hideserver:					"Nascondi server",
							submenu_openhidemenu:					"Gestisci elenco server"
						};
					case "ja":		// Japanese
						return {
							context_serverhider:					"サーバーの可視性",
							modal_header:						"サーバーリストの管理",
							submenu_hidefolder:					"フォルダを隠す",
							submenu_hideserver:					"サーバーを隠す",
							submenu_openhidemenu:					"サーバーリストの管理"
						};
					case "ko":		// Korean
						return {
							context_serverhider:					"서버 가시성",
							modal_header:						"서버 목록 관리",
							submenu_hidefolder:					"폴더 숨기기",
							submenu_hideserver:					"서버 숨기기",
							submenu_openhidemenu:					"서버 목록 관리"
						};
					case "lt":		// Lithuanian
						return {
							context_serverhider:					"Serverio matomumas",
							modal_header:						"Serverių sąrašo tvarkymas",
							submenu_hidefolder:					"Slėpti aplanką",
							submenu_hideserver:					"Slėpti serverį",
							submenu_openhidemenu:					"Tvarkyti serverių sąrašą"
						};
					case "nl":		// Dutch
						return {
							context_serverhider:					"Zichtbaarheid van de server",
							modal_header:						"Serverlijst beheren",
							submenu_hidefolder:					"Verberg map",
							submenu_hideserver:					"Verberg server",
							submenu_openhidemenu:					"Beheer serverlijst"
						};
					case "no":		// Norwegian
						return {
							context_serverhider:					"Server synlighet",
							modal_header:						"Administrere serverliste",
							submenu_hidefolder:					"Skjul mappe",
							submenu_hideserver:					"Skjul server",
							submenu_openhidemenu:					"Administrer serverliste"
						};
					case "pl":		// Polish
						return {
							context_serverhider:					"Widoczność serwera",
							modal_header:						"Zarządzanie listą serwerów",
							submenu_hidefolder:					"Ukryj folder",
							submenu_hideserver:					"Ukryj serwer",
							submenu_openhidemenu:					"Zarządzaj listą serwerów"
						};
					case "pt-BR":	// Portuguese (Brazil)
						return {
							context_serverhider:					"Visibilidade do servidor",
							modal_header:						"Gerenciando a lista de servidores",
							submenu_hidefolder:					"Ocultar pasta",
							submenu_hideserver:					"Esconder Servidor",
							submenu_openhidemenu:					"Gerenciar lista de servidores"
						};
					case "ro":		// Romanian
						return {
							context_serverhider:					"Vizibilitatea serverului",
							modal_header:						"Gestionarea listei serverelor",
							submenu_hidefolder:					"Ascundeți dosarul",
							submenu_hideserver:					"Ascundeți serverul",
							submenu_openhidemenu:					"Gestionați lista serverelor"
						};
					case "ru":		// Russian
						return {
							context_serverhider:					"Видимость сервера",
							modal_header:						"Управление списком серверов",
							submenu_hidefolder:					"Скрыть папку",
							submenu_hideserver:					"Скрыть сервер",
							submenu_openhidemenu:					"Управление списком серверов"
						};
					case "sv":		// Swedish
						return {
							context_serverhider:					"Servers synlighet",
							modal_header:						"Hantera serverlista",
							submenu_hidefolder:					"Dölj mapp",
							submenu_hideserver:					"Dölj server",
							submenu_openhidemenu:					"Hantera serverlista"
						};
					case "th":		// Thai
						return {
							context_serverhider:					"การเปิดเผยเซิร์ฟเวอร์",
							modal_header:						"การจัดการรายชื่อเซิร์ฟเวอร์",
							submenu_hidefolder:					"ซ่อนโฟลเดอร์",
							submenu_hideserver:					"ซ่อนเซิร์ฟเวอร์",
							submenu_openhidemenu:					"จัดการรายชื่อเซิร์ฟเวอร์"
						};
					case "tr":		// Turkish
						return {
							context_serverhider:					"Sunucu Görünürlüğü",
							modal_header:						"Sunucu Listesini Yönetme",
							submenu_hidefolder:					"Klasörü Gizle",
							submenu_hideserver:					"Sunucuyu Gizle",
							submenu_openhidemenu:					"Sunucu Listesini Yönetin"
						};
					case "uk":		// Ukrainian
						return {
							context_serverhider:					"Видимість сервера",
							modal_header:						"Керування списком серверів",
							submenu_hidefolder:					"Сховати папку",
							submenu_hideserver:					"Сховати сервер",
							submenu_openhidemenu:					"Керування списком серверів"
						};
					case "vi":		// Vietnamese
						return {
							context_serverhider:					"Hiển thị Máy chủ",
							modal_header:						"Quản lý danh sách máy chủ",
							submenu_hidefolder:					"Ẩn thư mục",
							submenu_hideserver:					"Ẩn máy chủ",
							submenu_openhidemenu:					"Quản lý danh sách máy chủ"
						};
					case "zh-CN":	// Chinese (China)
						return {
							context_serverhider:					"服务器可见性",
							modal_header:						"管理服务器列表",
							submenu_hidefolder:					"隐藏资料夹",
							submenu_hideserver:					"隐藏服务器",
							submenu_openhidemenu:					"管理服务器列表"
						};
					case "zh-TW":	// Chinese (Taiwan)
						return {
							context_serverhider:					"服務器可見性",
							modal_header:						"管理服務器列表",
							submenu_hidefolder:					"隱藏資料夾",
							submenu_hideserver:					"隱藏服務器",
							submenu_openhidemenu:					"管理服務器列表"
						};
					default:		// English
						return {
							context_serverhider:					"Server Visibility",
							modal_header:						"Managing Server List",
							submenu_hidefolder:					"Hide Folder",
							submenu_hideserver:					"Hide Server",
							submenu_openhidemenu:					"Manage Server List"
						};
				}
			}
		};
	})(window.BDFDB_Global.PluginUtils.buildPlugin(changeLog));
})();