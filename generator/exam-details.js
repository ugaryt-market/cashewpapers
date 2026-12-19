/*
    "Your exams" questions, shared by the sign-up page and the
    subject selection page: whether the student is sitting AS, A2
    or both this May/June, and their Cambridge exam zone. The home
    page uses the answers to count down to their next exam.
*/

const EXAM_DETAILS_CSS = `
        .exam-details {
            border: 0;
            margin: 0 0 var(--space-4);
            padding: 0;
            min-width: 0;
            text-transform: lowercase;
        }

        .exam-details legend {
            padding: 0;
            margin-bottom: var(--space-2);
            color: var(--text);
        }

        .exam-level-options {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-2);
        }

        .exam-level-option {
            flex: 1 1 120px;
            position: relative;
        }

        .exam-level-option input {
            position: absolute;
            opacity: 0;
            inset: 0;
            margin: 0;
            cursor: pointer;
        }

        .exam-level-option span {
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 44px;
            padding: var(--space-2) var(--space-3);
            border: 1px solid var(--border);
            background: #3a3c3f;
            color: var(--text);
            text-align: center;
            line-height: 1.3;
            transition: border-color 0.15s ease, color 0.15s ease;
        }

        .exam-level-option input:checked + span {
            border-color: var(--primary);
            color: var(--primary);
        }

        .exam-level-option input:focus-visible + span {
            outline: 2px solid var(--primary);
            outline-offset: 2px;
        }

        .exam-zone-field {
            margin-top: var(--space-4);
        }

        .exam-zone-field label {
            display: block;
            margin-bottom: var(--space-2);
        }

        .exam-zone-field select {
            width: 100%;
            min-height: 44px;
            padding: var(--space-2) var(--space-3);
            border: 1px solid var(--border);
            border-radius: 0;
            background: #3a3c3f;
            color: var(--text);
            font: inherit;
            text-transform: lowercase;
        }

        .exam-details-help {
            margin-top: var(--space-2);
            color: var(--muted);
            font-size: var(--font-small);
            line-height: 1.5;
        }
`;

function examDetailsFields({ required = false } = {}) {

    const levels = [
        ["as", "as level"],
        ["a2", "a2 (a level)"],
        ["both", "as + a2 together"]
    ];

    return `
                    <fieldset class="exam-details" id="exam-details">

                        <legend>what are you sitting this may/june?</legend>

                        <div class="exam-level-options">
                            ${levels.map(([value, label]) => `
                            <label class="exam-level-option">
                                <input type="radio" name="examLevel" value="${value}"${required ? " required" : ""}>
                                <span>${label}</span>
                            </label>`).join("")}
                        </div>

                        <div class="exam-zone-field">

                            <label for="examZone">your cambridge exam zone</label>

                            <select id="examZone" name="examZone">
                                <option value="">not sure yet</option>
                                <option value="1">zone 1</option>
                                <option value="2">zone 2</option>
                                <option value="3">zone 3</option>
                                <option value="4">zone 4</option>
                                <option value="5">zone 5</option>
                                <option value="6">zone 6</option>
                            </select>

                        </div>

                        <p class="exam-details-help">
                            we use this to count down to your first exam. exam dates differ slightly between zones; your school or exams officer can tell you which zone you're in.
                        </p>

                    </fieldset>
    `;
}

module.exports = { EXAM_DETAILS_CSS, examDetailsFields };
