/*
 * Cashew Papers
 * Study profile: the questions about a student's exams and maths
 * papers, shared by the sign-up page, the home page pop-up, the
 * subject picker and the profile page.
 *
 * Everything is kept in the account's metadata:
 *   exam_level       "as" | "a2"   (the part of the A Level being studied now)
 *   exam_country     two-letter country code
 *   exam_zone        "1"–"6"       (Cambridge administrative zone)
 *   exam_series      "june" | "march" (march only for India)
 *   maths_papers     ["2","4","5","6"] optional maths papers taken
 *   retakes          [{ subject, components: ["2"], series: "11" | "03", year }]
 *   exam_prompt_dismissed  true once the home pop-up is turned down
 */
(function () {

    /* Optional maths papers, and the year each can be sat in. */
    const MATHS_OPTIONS = [
        ["2", "pure 2", "paper 2", ["as"]],
        ["4", "mechanics", "paper 4", ["as", "a2"]],
        ["5", "probability & statistics 1", "paper 5", ["as", "a2"]],
        ["6", "probability & statistics 2", "paper 6", ["a2"]]
    ];

    const FEB_MARCH_COUNTRIES = ["IN"];

    let countriesPromise = null;

    function loadCountries(prefix) {
        if (!countriesPromise) {
            countriesPromise = fetch((prefix || "") + "data/countries.json")
                .then(response => {
                    if (!response.ok) throw new Error("countries " + response.status);
                    return response.json();
                })
                .catch(error => {
                    countriesPromise = null;
                    throw error;
                });
        }
        return countriesPromise;
    }

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    let fieldCount = 0;

    /*
        AS/A2, country, and when needed the zone (countries in more
        than one zone) and the series (India can sit Feb/March).
    */
    function mountExamFields(container, profile, options) {

        const settings = Object.assign({ prefix: "", required: false }, options || {});
        const id = "cpExam" + (++fieldCount);
        const current = Object.assign({ level: "", country: "", zone: "", series: "june" }, profile || {});

        container.textContent = "";
        container.classList.add("cp-exam-fields");

        /* AS or A2 */
        const levelSet = make("fieldset", "cp-field");
        levelSet.appendChild(make("legend", "cp-field-label", "which part of your a level are you studying for?"));

        const levelRow = make("div", "cp-choice-row");

        [["as", "as level", "first year"], ["a2", "a2", "second year"]].forEach(([value, label, hint]) => {
            const choice = make("label", "cp-choice");
            const input = make("input");
            input.type = "radio";
            input.name = id + "Level";
            input.value = value;
            input.checked = current.level === value;
            if (settings.required) input.required = true;
            const text = make("span", "cp-choice-text");
            text.appendChild(make("span", "cp-choice-title", label));
            text.appendChild(make("span", "cp-choice-hint", hint));
            choice.appendChild(input);
            choice.appendChild(text);
            levelRow.appendChild(choice);
        });

        levelSet.appendChild(levelRow);
        container.appendChild(levelSet);

        /* Country */
        const countryField = make("div", "cp-field");
        const countryLabel = make("label", "cp-field-label", "which country do you sit your exams in?");
        countryLabel.htmlFor = id + "Country";
        const countrySelect = make("select", "cp-select");
        countrySelect.id = id + "Country";
        if (settings.required) countrySelect.required = true;
        countrySelect.appendChild(new Option("loading countries...", ""));
        countryField.appendChild(countryLabel);
        countryField.appendChild(countrySelect);
        container.appendChild(countryField);

        /* Zone, for countries split across zones */
        const zoneField = make("div", "cp-field");
        zoneField.hidden = true;
        const zoneLabel = make("label", "cp-field-label", "which part of the country?");
        zoneLabel.htmlFor = id + "Zone";
        const zoneSelect = make("select", "cp-select");
        zoneSelect.id = id + "Zone";
        zoneField.appendChild(zoneLabel);
        zoneField.appendChild(zoneSelect);
        container.appendChild(zoneField);

        /* Series, for India */
        const seriesSet = make("fieldset", "cp-field");
        seriesSet.hidden = true;
        seriesSet.appendChild(make("legend", "cp-field-label", "which exam series are you sitting?"));
        const seriesRow = make("div", "cp-choice-row");

        [["june", "may/june"], ["march", "feb/march"]].forEach(([value, label]) => {
            const choice = make("label", "cp-choice");
            const input = make("input");
            input.type = "radio";
            input.name = id + "Series";
            input.value = value;
            input.checked = (current.series || "june") === value;
            const text = make("span", "cp-choice-text");
            text.appendChild(make("span", "cp-choice-title", label));
            choice.appendChild(input);
            choice.appendChild(text);
            seriesRow.appendChild(choice);
        });

        seriesSet.appendChild(seriesRow);
        container.appendChild(seriesSet);

        let countries = [];
        let zones = {};

        function countryByCode(code) {
            return countries.find(country => country.code === code) || null;
        }

        function refresh() {

            const country = countryByCode(countrySelect.value);
            const split = country && country.zones.length > 1;

            zoneField.hidden = !split;
            zoneSelect.required = !!(split && settings.required);

            if (split) {
                const keep = zoneSelect.value || current.zone;
                zoneSelect.textContent = "";
                zoneSelect.appendChild(new Option("choose your region", ""));
                country.zones.forEach(zone => {
                    const info = zones[zone] || {};
                    zoneSelect.appendChild(new Option((info.examples || info.name || "zone " + zone) + " (zone " + zone + ")", String(zone)));
                });
                zoneSelect.value = country.zones.map(String).indexOf(String(keep)) !== -1 ? String(keep) : "";
            }

            seriesSet.hidden = !(country && FEB_MARCH_COUNTRIES.indexOf(country.code) !== -1);
        }

        countrySelect.addEventListener("change", refresh);

        const ready = loadCountries(settings.prefix)
            .then(data => {
                countries = data.countries || [];
                zones = data.zones || {};
                countrySelect.textContent = "";
                countrySelect.appendChild(new Option("choose your country", ""));
                countries.forEach(country => countrySelect.appendChild(new Option(country.name, country.code)));
                countrySelect.value = current.country || "";
                refresh();
            })
            .catch(error => {
                console.error("cashewpapers: unable to load countries", error);
                countrySelect.textContent = "";
                countrySelect.appendChild(new Option("countries couldn't load. try again later", ""));
            });

        function read() {

            const level = container.querySelector('input[name="' + id + 'Level"]:checked');
            const series = container.querySelector('input[name="' + id + 'Series"]:checked');
            const country = countryByCode(countrySelect.value);

            let zone = "";
            if (country) {
                zone = country.zones.length === 1 ? String(country.zones[0]) : zoneSelect.value;
            }

            return {
                level: level ? level.value : "",
                country: country ? country.code : "",
                zone,
                series: country && FEB_MARCH_COUNTRIES.indexOf(country.code) !== -1 && series ? series.value : "june"
            };
        }

        return { read, ready };
    }

    /*
        The optional maths papers. Pure 1 and pure 3 are always
        included, so they're shown ticked and locked. Only the papers
        that can be sat in the student's year (as or a2) are offered.
    */
    function mountMathsPapers(container, selected, options) {

        const chosen = (selected || []).map(String);
        const id = "cpMaths" + (++fieldCount);

        container.textContent = "";
        container.classList.add("cp-maths-papers");

        const set = make("fieldset", "cp-field");
        set.appendChild(make("legend", "cp-field-label", "which maths papers are you taking?"));

        const always = make("div", "cp-maths-always");
        always.appendChild(make("span", "cp-maths-always-label", "always included"));
        [["pure 1", "paper 1"], ["pure 3", "paper 3"]].forEach(([label, hint]) => {
            const chip = make("span", "cp-maths-locked");
            chip.appendChild(make("span", "cp-maths-locked-tick", "✓"));
            chip.appendChild(make("span", "cp-choice-title", label));
            chip.appendChild(make("span", "cp-choice-hint", hint));
            always.appendChild(chip);
        });
        set.appendChild(always);

        const hint = make("p", "cp-field-hint");
        set.appendChild(hint);

        const grid = make("div", "cp-check-grid");
        const rows = [];

        MATHS_OPTIONS.forEach(([value, label, paper, levels]) => {
            const choice = make("label", "cp-check");
            const input = make("input");
            input.type = "checkbox";
            input.name = id;
            input.value = value;
            input.checked = chosen.indexOf(value) !== -1;
            const text = make("span", "cp-choice-text");
            text.appendChild(make("span", "cp-choice-title", label));
            text.appendChild(make("span", "cp-choice-hint", paper));
            choice.appendChild(input);
            choice.appendChild(text);
            grid.appendChild(choice);
            rows.push({ choice, input, levels });
        });

        set.appendChild(grid);
        container.appendChild(set);

        function setLevel(level) {
            const known = level === "as" || level === "a2";
            rows.forEach(row => {
                row.choice.hidden = known && row.levels.indexOf(level) === -1;
            });
            hint.textContent = level === "as"
                ? "for as level, tick the other paper you sit."
                : level === "a2"
                    ? "for a2, tick the other papers you sit."
                    : "tick the other papers you sit, and we'll only show you those.";
        }

        setLevel(options && options.level);

        /* Clicks inside must not toggle a card around it. */
        container.addEventListener("click", event => event.stopPropagation());

        return {
            setLevel,
            read() {
                return rows
                    .filter(row => !row.choice.hidden && row.input.checked)
                    .map(row => row.input.value);
            }
        };
    }

    /* Maths components a student sits: always 1 and 3, plus the ticked ones. */
    function mathsComponents(profile) {
        const extra = (profile && profile.mathsPapers) || [];
        return ["1", "3"].concat(extra.map(String));
    }

    window.CashewProfile = {
        MATHS_OPTIONS,
        loadCountries,
        mountExamFields,
        mountMathsPapers,
        mathsComponents
    };

})();
