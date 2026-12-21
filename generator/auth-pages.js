function authPageHTML(
    title,
    body,
    script
) {

    return `

<!DOCTYPE html>

<html lang="en">

<head>

    <meta charset="UTF-8">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0"
    >

    <title>
        ${String(title).toLowerCase()} · cashew papers
    </title>


    <link
        rel="stylesheet"
        href="../style.css?v=0.1.97"
    >


    <link
        rel="preconnect"
        href="https://fonts.googleapis.com"
    >

    <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossorigin
    >


    <link
        href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Questrial&display=swap"
        rel="stylesheet"
    >


    <script
        src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1"
    ></script>


    <script
        src="../auth.js?v=0.1.90"
    ></script>



    <style>

        body {
            font-family:
                "Questrial",
                Arial,
                Helvetica,
                sans-serif;

            font-weight:
                400;

            text-transform:
                lowercase;
        }

        button,
        input {
            font: inherit;
            text-transform: lowercase;
        }

        .brand-logo {
            width:
                150px;

            height:
                38px;

            display:
                block;

            object-fit:
                cover;

            object-position:
                center;
        }

        .auth-page {
            max-width: 460px;
            margin: var(--space-12) auto;
        }


        .auth-card {
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: 0;
            padding: var(--space-8);
            box-shadow: var(--shadow);
        }


        .auth-card h1 {
            margin-bottom: var(--space-2);
        }


        .auth-subtitle {
            color: var(--muted);
            margin-bottom: var(--space-6);
            line-height: 1.5;
        }


        .auth-field {
            margin-bottom: var(--space-4);
        }


        .auth-field label {
            display: block;
            font-weight:
            400;
            margin-bottom: var(--space-2);
        }


        .auth-field input {
            width: 100%;
            padding: var(--space-3) var(--space-3);
            border: 1px solid var(--border);
            border-radius: 0;
            background: #3a3c3f;
            color: var(--text);
            font-size: var(--font-body);
            font-weight: 400;
        }

        .auth-field input::placeholder {
            color: var(--muted);
        }

        .auth-field input:-webkit-autofill,
        .auth-field input:-webkit-autofill:hover,
        .auth-field input:-webkit-autofill:focus {
            -webkit-text-fill-color: var(--text);
            box-shadow: 0 0 0 1000px #3a3c3f inset;
            transition: background-color 9999s ease-out 0s;
        }


        .auth-submit {
            width: 100%;
            border: none;
            border-radius: 0;
            padding: var(--space-3);
            background: var(--primary);
            color: #333438;
            font-size: var(--font-body);
            font-weight:
            400;
            cursor: pointer;
        }


        .auth-message {
            margin-top: var(--space-4);
            font-size: var(--font-body);
            color: var(--muted);
            line-height: 1.5;
        }


        .auth-switch {
            margin-top: var(--space-4);
            text-align: center;
            color: var(--muted);
            font-size: var(--font-body);
        }


        .auth-switch a {
            color: var(--primary);
            font-weight:
            400;
        }


        .account-actions {
            display: flex;
            flex-direction: column;
            gap: var(--space-3);
        }


        .secondary-button {
            width: 100%;
            border: 1px solid var(--border);
            border-radius: 0;
            padding: var(--space-3);
            background: #3a3c3f;
            color: var(--text);
            font-size: var(--font-body);
            font-weight:
            400;
            cursor: pointer;
        }


        .confirmation-icon {
            width: 64px;
            height: 64px;
            border-radius: 0;
            background: #3a3127;
            color: var(--primary);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: var(--font-display);
            margin-bottom: var(--space-6);
        }

        .auth-hint {
            margin: var(--space-2) 0 0;
            color: var(--muted);
            font-size: var(--font-small);
        }

        .auth-message .cp-link-button {
            min-height: 0;
            color: var(--primary);
            font-size: inherit;
        }

        .auth-message p {
            margin: 0 0 var(--space-2);
        }

        .auth-cta {
            margin-top: var(--space-6);
            padding: var(--space-6) var(--space-8);
            border: 1px solid var(--primary);
            border-radius: var(--radius-card) !important;
            background: linear-gradient(160deg, rgba(255, 150, 79, 0.12), rgba(255, 150, 79, 0.02) 60%), var(--card);
        }

        .auth-cta h2 {
            margin: 0 0 var(--space-2);
            color: var(--heading);
            font-size: 22px;
            font-weight: 400;
        }

        .auth-cta-text {
            margin: 0 0 var(--space-4);
            color: var(--muted);
            line-height: 1.5;
        }

        .auth-perks {
            display: grid;
            gap: var(--space-3);
            margin: 0;
            padding: 0;
            list-style: none;
        }

        .auth-perks li {
            display: flex;
            gap: var(--space-3);
            align-items: flex-start;
            line-height: 1.4;
        }

        .auth-perks strong {
            display: block;
            color: var(--heading);
            font-weight: 400;
        }

        .auth-perks li > span > span {
            display: block;
            color: var(--muted);
            font-size: var(--font-small);
        }

        .auth-perk-tick {
            flex: 0 0 22px;
            width: 22px;
            height: 22px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            margin-top: 1px;
            border-radius: 50% !important;
            background: rgba(255, 150, 79, 0.18);
            color: var(--primary);
            font-size: 12px;
        }

        .auth-cta-button {
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 52px;
            margin-top: var(--space-6);
            border: 1px solid var(--primary);
            border-radius: var(--radius-control) !important;
            background: var(--primary);
            color: #333438;
            font-size: 18px;
            text-decoration: none;
            transition: filter 0.15s ease, transform 0.15s ease;
        }

        .auth-cta-button:hover {
            filter: brightness(1.06);
            transform: translateY(-1px);
        }

        .auth-cta-quiet {
            border-color: var(--border);
            background: transparent;
        }

        .auth-check-panel {
            text-align: center;
        }

        .auth-check-icon {
            width: 64px;
            height: 64px;
            margin: 0 auto var(--space-4);
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50% !important;
            background: rgba(255, 150, 79, 0.16);
            color: var(--primary);
            font-size: 30px;
        }

        .auth-check-panel h2 {
            font-size: 28px;
        }

        .auth-check-panel h2:focus {
            outline: none;
        }

        .auth-check-lead {
            margin: var(--space-2) 0 var(--space-1);
            color: var(--text);
        }

        .auth-check-email {
            margin: 0 0 var(--space-6);
            color: var(--primary);
            font-size: 18px;
            word-break: break-all;
            text-transform: none;
        }

        .auth-check-steps {
            margin: 0 0 var(--space-4);
            padding: var(--space-4) var(--space-4) var(--space-4) var(--space-8);
            border-radius: var(--radius-control) !important;
            background: var(--surface-raised);
            text-align: left;
            line-height: 1.6;
        }

        .auth-check-note {
            margin: 0;
            color: var(--muted);
            font-size: var(--font-small);
            line-height: 1.5;
        }

        .auth-check-panel .cp-modal-actions {
            justify-content: center;
            flex-direction: row-reverse;
            gap: var(--space-6);
        }

        .auth-check-panel .cp-form-status {
            margin-top: var(--space-2);
        }

        .auth-check-change {
            min-height: 0;
            margin-top: var(--space-2);
        }

        @media (min-width: 900px) {
            .auth-page-split {
                max-width: 960px;
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: var(--space-6);
                align-items: start;
            }

            .auth-page-split .auth-cta {
                margin-top: 0;
            }
        }

        @media (max-width: 480px) {
            .auth-cta {
                padding: var(--space-6);
            }
        }

    </style>

</head>


<body>

<nav>

    <div class="nav-inner">

        <a
            class="logo"
            href="../"
            aria-label="cashewpapers"
        >
            <img
                class="brand-logo"
                src="../assets/cashewpapers.svg"
                alt="cashewpapers"
            >
        </a>

    </div>

</nav>


<main>

    ${body}

</main>


<footer>

    cashew papers · <span data-current-year>${new Date().getFullYear()}</span> · version beta 0.1.2

</footer>

<script>document.querySelectorAll("[data-current-year]").forEach(function (node) { node.textContent = new Date().getFullYear(); });</script>


${script}


<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "8b6d9e3617b64ad1885ff1b1ed07da3d"}'></script><!-- End Cloudflare Web Analytics -->
</body>

</html>

    `;

}


/* ============================================================
   WHAT AN ACCOUNT GETS YOU
   ============================================================ */

const ACCOUNT_PERKS = [
    ["count down to your exams", "your next paper and how many days are left, on your home page."],
    ["plan papers on a calendar", "schedule past papers for the weeks before your exams."],
    ["track what you've done", "mark papers as completed and log your scores."],
    ["your subjects up front", "only the subjects you take, right on the home page."]
];

function perksHTML() {

    return `<ul class="auth-perks">${ACCOUNT_PERKS.map(([title, text]) => `
                    <li><span class="auth-perk-tick" aria-hidden="true">✓</span><span><strong>${title}</strong><span>${text}</span></span></li>`).join("")}
                </ul>`;
}


/* ============================================================
   LOGIN
   ============================================================ */

function generateLoginPage() {

    return authPageHTML(

        "Log In",

        `

        <div class="auth-page auth-page-split">

            <div class="auth-card">

                <h1>
                    Log in
                </h1>


                <p class="auth-subtitle">
                    Welcome back. Log in to pick up where you left off.
                </p>


                <form id="loginForm">

                    <div class="auth-field">

                        <label for="email">
                            Email
                        </label>

                        <input
                            id="email"
                            type="email"
                            autocomplete="email"
                            required
                        >

                    </div>


                    <div class="auth-field">

                        <label for="password">
                            Password
                        </label>

                        <input
                            id="password"
                            type="password"
                            autocomplete="current-password"
                            required
                        >

                    </div>


                    <button
                        class="auth-submit"
                        type="submit"
                    >
                        Log in
                    </button>

                </form>


                <div
                    id="authMessage"
                    class="auth-message"
                    role="status"
                ></div>

            </div>


            <section class="auth-cta" aria-labelledby="authCtaTitle">

                <h2 id="authCtaTitle">new here? sign up, it's free</h2>

                <p class="auth-cta-text">all it takes is an email and a password. with an account you can:</p>

                ${perksHTML()}

                <a class="auth-cta-button" href="../signup/">create a free account</a>

            </section>

        </div>

        `,

        `

        <script>

        const loginMessage =
            document.getElementById("authMessage");

        function offerResend(email) {

            loginMessage.textContent = "";

            const text = document.createElement("p");
            text.textContent = "you haven't verified your email yet. click the link we sent to " + email + " (check your spam folder too).";

            const button = document.createElement("button");
            button.type = "button";
            button.className = "cp-link-button";
            button.textContent = "send the verification email again";

            button.addEventListener("click", async () => {
                button.disabled = true;
                try {
                    await resendSignupEmail(email);
                    button.textContent = "sent. check your inbox";
                } catch (error) {
                    button.disabled = false;
                    button.textContent = error.message;
                }
            });

            loginMessage.appendChild(text);
            loginMessage.appendChild(button);
        }

        document
            .getElementById("loginForm")
            .addEventListener(
                "submit",
                async event => {

                    event.preventDefault();


                    const email =
                        document
                            .getElementById("email")
                            .value
                            .trim();


                    const password =
                        document
                            .getElementById("password")
                            .value;


                    loginMessage.textContent =
                        "Logging in...";


                    try {

                        await signInUser(
                            email,
                            password
                        );


                        window.location.href =
                            "../";

                    } catch (error) {

                        if (/not confirmed/i.test(error.message || "")) {
                            offerResend(email);
                            return;
                        }

                        loginMessage.textContent =
                            error.message;

                    }

                }
            );

        </script>

        `

    );

}


/* ============================================================
   SIGN UP
   ============================================================ */

function generateSignupPage() {

    return authPageHTML(

        "Create Account",

        `

        <div class="auth-page">

            <div class="auth-card">

                <h1>
                    Create your free account
                </h1>


                <p class="auth-subtitle">
                    Just an email and a password. You'll pick your subjects next.
                </p>


                <form id="signupForm">

                    <div class="auth-field">

                        <label for="email">
                            Email
                        </label>

                        <input
                            id="email"
                            type="email"
                            autocomplete="email"
                            required
                        >

                    </div>


                    <div class="auth-field">

                        <label for="password">
                            Password
                        </label>

                        <input
                            id="password"
                            type="password"
                            autocomplete="new-password"
                            minlength="6"
                            aria-describedby="passwordHint"
                            required
                        >

                        <p class="auth-hint" id="passwordHint">at least 6 characters.</p>

                    </div>


                    <button
                        class="auth-submit"
                        type="submit"
                    >
                        Create account
                    </button>

                </form>


                <div
                    id="authMessage"
                    class="auth-message"
                    role="status"
                ></div>


                <div class="auth-switch">

                    Already have an account?

                    <a href="../login/">
                        Log in
                    </a>

                </div>

            </div>


            <section class="auth-cta auth-cta-quiet" aria-label="what you get">

                ${perksHTML()}

            </section>

        </div>


        <div class="cp-modal" id="checkEmail" hidden role="dialog" aria-modal="true" aria-labelledby="checkEmailTitle">

            <div class="cp-modal-panel auth-check-panel">

                <div class="auth-check-icon" aria-hidden="true">✉</div>

                <h2 id="checkEmailTitle" tabindex="-1">check your email</h2>

                <p class="auth-check-lead">your account has been created. we've sent a verification link to</p>

                <p class="auth-check-email" id="checkEmailAddress"></p>

                <ol class="auth-check-steps">
                    <li>open the email from cashew papers.</li>
                    <li>click the link inside it to verify your account.</li>
                    <li>you'll be logged in and taken to choose your subjects.</li>
                </ol>

                <p class="auth-check-note">can't see it? check your spam or junk folder. it can take a minute or two to arrive.</p>

                <div class="cp-modal-actions">
                    <button type="button" class="cp-link-button" id="checkEmailResend">resend the email</button>
                    <button type="button" class="cp-button" id="checkEmailClose">got it</button>
                </div>

                <p class="cp-form-status" id="checkEmailStatus" role="status"></p>

                <button type="button" class="cp-link-button auth-check-change" id="checkEmailChange">wrong email? use a different one</button>

            </div>

        </div>

        `,

        `

        <script>

        const checkEmail =
            document.getElementById("checkEmail");

        const resendButton =
            document.getElementById("checkEmailResend");

        const resendStatus =
            document.getElementById("checkEmailStatus");

        let signedUpEmail = "";

        function showCheckEmail(email) {

            signedUpEmail = email;
            document.getElementById("checkEmailAddress").textContent = email;
            resendStatus.textContent = "";
            resendButton.disabled = false;
            checkEmail.hidden = false;
            document.getElementById("checkEmailTitle").focus();
        }

        function hideCheckEmail() {
            checkEmail.hidden = true;
        }

        document.getElementById("checkEmailClose").addEventListener("click", hideCheckEmail);

        document.getElementById("checkEmailChange").addEventListener("click", () => {
            hideCheckEmail();
            document.getElementById("authMessage").textContent = "";
            const field = document.getElementById("email");
            field.value = "";
            document.getElementById("password").value = "";
            field.focus();
        });

        checkEmail.addEventListener("click", event => {
            if (event.target === checkEmail) hideCheckEmail();
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !checkEmail.hidden) hideCheckEmail();
        });

        resendButton.addEventListener("click", async () => {

            resendButton.disabled = true;
            resendStatus.textContent = "sending...";

            try {
                await resendSignupEmail(signedUpEmail);
                resendStatus.textContent = "sent again. give it a minute, then check your inbox and spam folder.";
                setTimeout(() => { resendButton.disabled = false; }, 30000);
            } catch (error) {
                resendStatus.textContent = error.message;
                resendButton.disabled = false;
            }
        });

        document
            .getElementById("signupForm")
            .addEventListener(
                "submit",
                async event => {

                    event.preventDefault();


                    const email =
                        document
                            .getElementById("email")
                            .value
                            .trim();


                    const password =
                        document
                            .getElementById("password")
                            .value;


                    const message =
                        document
                            .getElementById(
                                "authMessage"
                            );


                    message.textContent =
                        "Creating your account...";


                    try {

                        const data =
                            await signUpUser(
                                email,
                                password
                            );


                        /*
                            No session means email
                            confirmation is required.
                        */

                        if (
                            !data.session
                        ) {

                            message.innerHTML =
                                'account created. <button type="button" class="cp-link-button" id="reopenCheckEmail">verify your email to continue</button>';

                            document
                                .getElementById("reopenCheckEmail")
                                .addEventListener("click", () => showCheckEmail(email));

                            showCheckEmail(email);

                            return;

                        }


                        /*
                            Fallback for projects where
                            email confirmation is disabled.
                        */

                        window.location.href =
                            "../select-subjects/";

                    } catch (error) {

                        message.textContent =
                            error.message;

                    }

                }
            );

        </script>

        `

    );

}


/* ============================================================
   EMAIL CONFIRMED
   ============================================================ */

function generateEmailConfirmedPage() {

    return authPageHTML(

        "Email Verified",

        `

        <div class="auth-page">

            <div class="auth-card">

                <div
                    class="confirmation-icon"
                >
                    ✓
                </div>


                <h1>
                    Email verified
                </h1>


                <p
                    class="auth-subtitle"
                    id="confirmationMessage"
                >
                    Your email has been verified.
                    Taking you to subject selection...
                </p>

            </div>

        </div>

        `,

        `

        <script>

        async function finishVerification() {

            const message =
                document.getElementById(
                    "confirmationMessage"
                );


            const user =
                await getCurrentUser();


            if (!user) {

                message.textContent =
                    "Your email was verified, but your session could not be loaded. Please log in to continue.";

                setTimeout(
                    () => {

                        window.location.href =
                            "../login/";

                    },
                    2500
                );

                return;

            }


            setTimeout(
                () => {

                    window.location.href =
                        "../select-subjects/";

                },
                1200
            );

        }


        finishVerification();

        </script>

        `

    );

}


/* ============================================================
   ACCOUNT
   ============================================================ */

function generateAccountPage() {

    return authPageHTML(

        "Profile",

        `

        <div class="auth-page">

            <div class="auth-card">

                <h1>
                    Profile
                </h1>


                <p
                    id="accountEmail"
                    class="auth-subtitle"
                >
                    Loading...
                </p>


                <div
                    class="account-actions"
                >

                    <button
                        id="editSubjects"
                        class="secondary-button"
                        type="button"
                    >
                        Edit subjects
                    </button>


                    <button
                        id="logoutButton"
                        class="auth-submit"
                        type="button"
                    >
                        Log out
                    </button>

                </div>

            </div>

        </div>

        `,

        `

        <script>

        async function loadAccount() {

            const user =
                await getCurrentUser();


            if (!user) {

                window.location.href =
                    "../login/";

                return;

            }


            document
                .getElementById(
                    "accountEmail"
                )
                .textContent =
                    user.email ||
                    "Account";

        }


        document
            .getElementById(
                "editSubjects"
            )
            .addEventListener(
                "click",
                () => {

                    window.location.href =
                        "../select-subjects/";

                }
            );


        document
            .getElementById(
                "logoutButton"
            )
            .addEventListener(
                "click",
                async () => {

                    try {

                        await signOutUser();

                        window.location.href =
                            "../";

                    } catch (error) {

                        alert(
                            error.message
                        );

                    }

                }
            );


        loadAccount();

        </script>

        `

    );

}


module.exports = {

    generateLoginPage,

    generateSignupPage,

    generateEmailConfirmedPage,

    generateAccountPage

};
