(() => {
	"use strict";

	const $ = (selector, scope = document) => scope.querySelector(selector);
	const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

	/* Header elevation */
	const header = $("[data-header]");

	if (header) {
		const updateHeader = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
		updateHeader();
		window.addEventListener("scroll", updateHeader, { passive: true });
	}

	/* Mobile navigation */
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

	/* Scrollspy */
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

	/* Command filtering */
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

	/* Instatus status badge */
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
				// Keep the last known state if the status page cannot be reached.
			}
		};

		loadStatus();
		setInterval(loadStatus, 120000);
	}

	/* Image tooltips */
	const IMAGE_TOOLTIPS = {
		"death-effects": "Double brackets look up a page on the configured wiki.",
		"template-stub": "Curly brackets search the Template namespace.",
		"media-gallery": "ALT shows the caption of the image from the gallery on the wiki page.",
		"setup-panel": "The setup panel can be run via /setup. It is used for admins as a dashboard to manage its settings.",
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

	/* Tooltips */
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

	/* Footer year */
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