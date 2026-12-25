(() => {
	"use strict";

	const $ = (selector, scope = document) => scope.querySelector(selector);
	const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

	/* header elevation */
	const header = $("[data-header]");

	if (header) {
		const updateHeader = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
		updateHeader();
		window.addEventListener("scroll", updateHeader, { passive: true });
	}

	/* mobile nav */
	const headerInner = $(".header-inner");
	const nav = $("[data-nav-menu]");
	const navToggle = $("[data-nav-toggle]");
	const mobileQuery = window.matchMedia("(max-width: 840px)");

	if (headerInner && nav && navToggle) {
		const setNav = (open) => {
			nav.classList.toggle("is-open", open);
			navToggle.setAttribute("aria-expanded", String(open));
			navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
		};

		navToggle.addEventListener("click", () => setNav(!nav.classList.contains("is-open")));

		nav.addEventListener("click", (event) => {
			if (event.target.closest("a")) setNav(false);
		});

		document.addEventListener("keydown", (event) => {
			if (event.key === "Escape" && nav.classList.contains("is-open")) {
				setNav(false);
				navToggle.focus();
			}
		});

		document.addEventListener("click", (event) => {
			if (mobileQuery.matches && nav.classList.contains("is-open") && !headerInner.contains(event.target)) {
				setNav(false);
			}
		});

		mobileQuery.addEventListener("change", () => setNav(false));
	}

	/* scrollspy */
	const navLinks = $$(".nav-links a");
	const spySections = navLinks
		.map((link) => link.getAttribute("href"))
		.filter((href) => href && href.startsWith("#"))
		.map((href) => $(href))
		.filter(Boolean);

	if ("IntersectionObserver" in window && spySections.length) {
		const spy = new IntersectionObserver((entries) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return;
				navLinks.forEach((link) => {
					const active = link.getAttribute("href") === `#${entry.target.id}`;
					link.classList.toggle("is-active", active);
					if (active) link.setAttribute("aria-current", "location");
					else link.removeAttribute("aria-current");
				});
			});
		}, { rootMargin: "-45% 0px -50% 0px" });

		spySections.forEach((section) => spy.observe(section));
	}

	/* command filtering */
	const commandList = $("[data-command-list]");
	const commands = commandList ? $$("[data-command]", commandList) : [];
	const searchInput = $("[data-command-search]");
	const filterChips = $$("[data-filter]");
	const emptyState = $("[data-command-empty]");
	const countLabel = $("[data-command-count]");
	const resetButton = $("[data-command-reset]");

	if (commandList && searchInput && commands.length) {
		let activeFilter = "all";

		const applyFilters = () => {
			const query = searchInput.value.trim().toLowerCase();
			let visible = 0;

			commands.forEach((command) => {
				const matchesCategory = activeFilter === "all" || command.dataset.category === activeFilter;
				const haystack = `${command.dataset.name} ${command.textContent}`.toLowerCase();
				const matchesQuery = !query || haystack.includes(query);
				const show = matchesCategory && matchesQuery;

				command.hidden = !show;
				if (show) visible += 1;
			});

			if (emptyState) emptyState.hidden = visible !== 0;
			if (countLabel) countLabel.textContent = `${visible} command${visible === 1 ? "" : "s"}`;
			if (resetButton) resetButton.hidden = visible === commands.length && activeFilter === "all" && !query;
		};

		const selectChip = (selectedChip) => {
			activeFilter = selectedChip.dataset.filter;
			filterChips.forEach((chip) => {
				const selected = chip === selectedChip;
				chip.classList.toggle("is-selected", selected);
				chip.setAttribute("aria-pressed", String(selected));
			});
		};

		filterChips.forEach((chip) => {
			chip.addEventListener("click", () => {
				selectChip(chip);
				applyFilters();
			});
		});

		searchInput.addEventListener("input", applyFilters);

		if (resetButton) {
			resetButton.addEventListener("click", () => {
				searchInput.value = "";
				const allChip = filterChips.find((chip) => chip.dataset.filter === "all");
				if (allChip) selectChip(allChip);
				applyFilters();
				searchInput.focus();
			});
		}

		document.addEventListener("keydown", (event) => {
			const target = event.target;
			const isTyping = target instanceof HTMLElement
				&& (target.matches("input, textarea, select") || target.isContentEditable);

			if (event.key === "/" && !isTyping && !event.defaultPrevented) {
				event.preventDefault();
				searchInput.focus();
			}
		});

		applyFilters();
	}

	/* instatus status badge */
	const statusBadge = $("[data-status-badge]");
	const statusLabel = $("[data-status-label]");

	if (statusBadge && statusLabel) {
		const STATUS_STATES = {
			UP: { state: "up", label: "All systems operational" },
			HASISSUES: { state: "down", label: "Active incident" },
			UNDERMAINTENANCE: { state: "maintenance", label: "Under maintenance" }
		};

		let widthTimer;

		const setStatus = (state, label) => {
			if (statusBadge.dataset.state === state && statusLabel.textContent === label) return;

			const from = statusBadge.getBoundingClientRect().width;
			statusBadge.style.width = `${from}px`;
			statusBadge.dataset.state = state;
			statusLabel.textContent = label;

			statusBadge.style.width = "auto";
			const to = statusBadge.getBoundingClientRect().width;
			statusBadge.style.width = `${from}px`;
			void statusBadge.offsetWidth;
			statusBadge.style.width = `${to}px`;

			clearTimeout(widthTimer);
			widthTimer = setTimeout(() => {
				statusBadge.style.width = "";
			}, 300);
		};

		const loadStatus = async () => {
			try {
				const response = await fetch("https://whostacking.instatus.com/summary.json", {
					headers: { Accept: "application/json" },
					signal: AbortSignal.timeout(8000)
				});
				if (!response.ok) throw new Error(`HTTP ${response.status}`);

				const data = await response.json();
				const pageStatus = data.page && data.page.status;
				const info = STATUS_STATES[pageStatus] || { state: "unknown", label: "Status unknown" };

				if (data.page && data.page.name) statusBadge.title = `${data.page.name} status`;
				setStatus(info.state, info.label);
			} catch {
				// keep the last known state if the status page can't be reached
			}
		};

		loadStatus();
		setInterval(loadStatus, 120000);
	}

	/* image tooltips */
	const IMAGE_TOOLTIPS = {
		"death-effects": "Double brackets look up a page on the configured wiki.",
		"template-stub": "Curly brackets search the Template namespace.",
		"media-gallery": "ALT shows the caption of the image from the gallery on the wiki page.",
		"setup-panel": "The setup panel can be run via /panel. It is used for admins as a dashboard to manage its settings.",
	};

	$$(".examples .example img").forEach((image) => {
		const key = image.getAttribute("src").split("/").pop().replace(/\.[^.]+$/, "");
		const text = IMAGE_TOOLTIPS[key];
		if (!text) return;

		image.dataset.tooltip = text;
		image.dataset.tooltipTrigger = "";
		image.tabIndex = 0;
		image.setAttribute("aria-describedby", "site-tooltip");
	});

	/* tooltips */
	const tooltip = $("[data-tooltip-bubble]");
	const tooltipTriggers = $$("[data-tooltip-trigger]");

	if (tooltip && tooltipTriggers.length) {
		const floating = window.FloatingUIDOM;
		let stopPositioning;

		const positionTooltip = (trigger) => {
			if (stopPositioning) stopPositioning();

			if (!floating) {
				const rect = trigger.getBoundingClientRect();
				Object.assign(tooltip.style, {
					left: `${rect.left}px`,
					top: `${rect.top - tooltip.offsetHeight - 8}px`
				});
				return;
			}

			stopPositioning = floating.autoUpdate(trigger, tooltip, () => {
				floating.computePosition(trigger, tooltip, {
					placement: "top",
					strategy: "fixed",
					middleware: [floating.offset(8), floating.flip(), floating.shift({ padding: 12 })]
				}).then(({ x, y }) => {
					Object.assign(tooltip.style, { left: `${x}px`, top: `${y}px` });
				});
			});
		};

		const showTooltip = (trigger) => {
			tooltip.textContent = trigger.dataset.tooltip;
			tooltip.classList.add("is-open");
			positionTooltip(trigger);
		};

		const hideTooltip = () => {
			tooltip.classList.remove("is-open");
			if (stopPositioning) {
				stopPositioning();
				stopPositioning = undefined;
			}
		};

		tooltipTriggers.forEach((trigger) => {
			trigger.addEventListener("mouseenter", () => showTooltip(trigger));
			trigger.addEventListener("mouseleave", hideTooltip);
			trigger.addEventListener("focus", () => showTooltip(trigger));
			trigger.addEventListener("blur", hideTooltip);
		});

		document.addEventListener("keydown", (event) => {
			if (event.key === "Escape") hideTooltip();
		});
	}

	/* example image lightbox */
	const lightbox = $("[data-lightbox]");
	const lightboxImage = $("[data-lightbox-image]");
	const lightboxClose = $("[data-lightbox-close]");

	if (lightbox && lightboxImage && typeof lightbox.showModal === "function") {
		let unlockTimer;

		const lockScroll = () => {
			clearTimeout(unlockTimer);

			// measure the scrollbar before it disappears so the page doesn't shift
			if (!document.documentElement.classList.contains("lightbox-open")) {
				const scrollbar = window.innerWidth - document.documentElement.clientWidth;
				document.documentElement.style.setProperty("--scrollbar-width", `${scrollbar}px`);
			}

			document.documentElement.classList.add("lightbox-open");
		};

		const unlockScroll = () => {
			clearTimeout(unlockTimer);

			// wait for the fade-out to finish before the scrollbar comes back
			unlockTimer = setTimeout(() => {
				if (!lightbox.open) document.documentElement.classList.remove("lightbox-open");
			}, 250);
		};

		const openLightbox = (trigger) => {
			lockScroll();

			lightboxImage.src = trigger.currentSrc || trigger.src;
			lightboxImage.alt = trigger.alt;
			lightbox.showModal();
		};

		const closeLightbox = () => {
			if (lightbox.open) lightbox.close();
		};

		$$(".examples .example img").forEach((trigger) => {
			trigger.tabIndex = 0;
			trigger.setAttribute("role", "button");

			trigger.addEventListener("click", () => openLightbox(trigger));

			trigger.addEventListener("keydown", (event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				openLightbox(trigger);
			});
		});

		if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);

		lightbox.addEventListener("close", unlockScroll);

		lightbox.addEventListener("click", (event) => {
			if (event.target === lightbox) closeLightbox();
		});
	}

	/* hero float drift: the hero cards glide around on their own while not hovered */
	const heroRight = $(".hero-right");
	const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

	if (heroRight && !reducedMotion.matches && "requestAnimationFrame" in window) {
		const wander = (scale, minFreq, maxFreq) => ({
			a1: scale * (0.6 + Math.random() * 0.4),
			w1: minFreq + Math.random() * (maxFreq - minFreq),
			p1: Math.random() * Math.PI * 2,
			a2: scale * (0.25 + Math.random() * 0.25),
			w2: minFreq + Math.random() * (maxFreq - minFreq),
			p2: Math.random() * Math.PI * 2
		});

		const sample = (w, t) => w.a1 * Math.sin(w.w1 * t + w.p1) + w.a2 * Math.sin(w.w2 * t + w.p2);

		const drifters = [
			{ element: $(".cool-thing-wrapper", heroRight), range: 10, tilt: 2.5 },
			{ element: $(".chat", heroRight), range: 12, tilt: 1.5 }
		]
			.filter((drifter) => drifter.element)
			.map((drifter) => Object.assign(drifter, {
				x: wander(drifter.range * 0.7, 0.3, 0.8),
				y: wander(drifter.range * 0.7, 0.3, 0.8),
				angle: wander(drifter.tilt, 0.2, 0.5),
				settle: 1,
				hovering: false
			}));

		drifters.forEach((drifter) => {
			drifter.element.addEventListener("pointerenter", () => { drifter.hovering = true; });
			drifter.element.addEventListener("pointerleave", () => { drifter.hovering = false; });
		});

		let visible = true;
		if ("IntersectionObserver" in window) {
			new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(heroRight);
		}

		let last = performance.now();

		const tick = (now) => {
			const delta = Math.min((now - last) / 1000, 0.05);
			last = now;

			if (visible) {
				const t = now / 1000;
				const ease = 1 - Math.exp(-delta * 5);

				drifters.forEach((drifter) => {
					drifter.settle += ((drifter.hovering ? 0 : 1) - drifter.settle) * ease;

					const k = drifter.settle;
					const x = sample(drifter.x, t) * k;
					const y = sample(drifter.y, t) * k;
					const angle = sample(drifter.angle, t) * k;

					drifter.element.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
					drifter.element.style.rotate = `${angle.toFixed(2)}deg`;
				});
			}

			requestAnimationFrame(tick);
		};

		requestAnimationFrame(tick);
	}

	/* servers: one data list, rendered into the marquee rows */
	const SERVERS = [
		{ name: "CONECORP", href: "https://discord.gg/Tj3yYtDttY", brand: "#e8842f", icon: "assets/images/servers/conecorp.webp" },
		{ name: "Cookie Entertainment", href: "https://discord.gg/cookie-entertainment-566672512919011348", brand: "#4aa8ff", icon: "assets/images/servers/cookie.webp" },
		{ name: "Fisch Official Wiki", href: "https://discord.gg/fischwiki", brand: "#d4d4d4", icon: "assets/images/servers/fisch.webp" },
		{ name: "tagging.wiki", href: "https://discord.gg/vXZ54WR7fp", brand: "#a97bf5", icon: "assets/images/servers/tagging.webp" },
		{ name: "Official DOORS Wiki", href: "https://dsc.gg/doorswiki", brand: "#5865f2", icon: "assets/images/servers/doors.webp" },
		{ name: "Something Community Will Happen", href: "https://discord.gg/HbGJazBq9u", brand: "#5865f2", icon: "assets/images/servers/something-community-will-happen.png" }
	];

	const serverTracks = $$("[data-server-track]");

	const createServerPill = (server) => {
		const item = document.createElement("li");
		const link = document.createElement("a");
		link.className = "server-pill";
		link.href = server.href;
		link.target = "_blank";
		link.rel = "noopener";
		link.style.setProperty("--brand", server.brand);

		const avatar = document.createElement("span");
		avatar.className = "server-avatar";
		const image = document.createElement("img");
		image.src = server.icon;
		image.alt = "";
		image.width = 40;
		image.height = 40;
		image.loading = "lazy";
		image.decoding = "async";
		avatar.append(image);

		const label = document.createElement("span");
		label.className = "server-name";
		label.textContent = server.name;

		link.append(avatar, label);
		item.append(link);
		return item;
	};

	if (serverTracks.length) {
		const perRow = Math.ceil(SERVERS.length / serverTracks.length);

		SERVERS.forEach((server, index) => {
			serverTracks[Math.floor(index / perRow)].append(createServerPill(server));
		});
	}

	/* server marquee: repeat the pills so the loop covers wide screens */
	if (serverTracks.length && !reducedMotion.matches) {
		const PILL_SPEED = 40; // px per second

		const setupServerTrack = (track) => {
			$$("[data-clone]", track).forEach((clone) => clone.remove());

			const items = [...track.children];
			const gap = parseFloat(getComputedStyle(items[0]).marginRight) || 0;
			const groupWidth = items.reduce((total, item) => total + item.getBoundingClientRect().width + gap, 0);
			if (!groupWidth) return;

			let totalWidth = groupWidth;
			while (totalWidth < window.innerWidth * 2) {
				items.forEach((item) => {
					const clone = item.cloneNode(true);
					clone.setAttribute("data-clone", "");
					// keep it clickable for the marquee but out of the tab order
					clone.querySelectorAll("a").forEach((link) => link.setAttribute("tabindex", "-1"));
					track.append(clone);
				});
				totalWidth += groupWidth;
			}

			track.style.setProperty("--marquee-shift", `-${groupWidth}px`);
			track.style.setProperty("--marquee-duration", `${(groupWidth / PILL_SPEED).toFixed(2)}s`);
			track.setAttribute("data-ready", "");
		};

		const setupServerTracks = () => serverTracks.forEach(setupServerTrack);
		setupServerTracks();

		let serverResizeTimer;
		window.addEventListener("resize", () => {
			clearTimeout(serverResizeTimer);
			serverResizeTimer = setTimeout(setupServerTracks, 200);
		});

		if (document.fonts) document.fonts.ready.then(setupServerTracks);
	}

	/* footer year */
	const yearLabel = $("[data-year]");
	if (yearLabel) yearLabel.textContent = String(new Date().getFullYear());
})();

let lastConfetti = 0;

document.querySelectorAll('true').forEach((element) => {
	element.addEventListener('mouseenter', () => {
		if (Date.now() - lastConfetti < 250) return;

		lastConfetti = Date.now();

		confetti({
			particleCount: 200,
			angle: 60,
			spread: 55,
			origin: { x: 0 },
		});

		confetti({
			particleCount: 200,
			angle: 120,
			spread: 55,
			origin: { x: 1 },
		});
	});
});

window.addEventListener('DOMContentLoaded', () => {
	if (!window.twemoji) return;

	twemoji.parse(document.body, {
		folder: 'svg',
		ext: '.svg'
	});
});