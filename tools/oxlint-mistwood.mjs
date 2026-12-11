// Mistwood conventions as Oxlint rules (jsPlugins, ESLint-plugin format). Registered in .oxlintrc.json.
// shortcut: jsPlugins is alpha in oxlint 1.x; if an upgrade breaks it, port these checks to scripts/.

const RAW_CONTROLS = new Set(["button", "input", "select", "dialog", "textarea"]);
const THIRD_PARTY_ORIGINS =
    /\b(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|googletagmanager\.com|google-analytics\.com)\b/i;

const norm = (p) => String(p ?? "").replaceAll("\\", "/");
const inPrimitives = (file) => /(^|\/)src\/ui\/primitives\//.test(norm(file));

const noUseEffect = {
    meta: {
        type: "problem",
        messages: {
            banned: "useEffect is banned; use derived values, event handlers, key, or refs (or disable with a one-line why for a browser subscription).",
        },
    },
    create(context) {
        return {
            ImportSpecifier(node) {
                if (node.imported?.type === "Identifier" && node.imported.name === "useEffect")
                    context.report({ node, messageId: "banned" });
            },
            CallExpression(node) {
                const { callee } = node;
                if (callee.type === "Identifier" && callee.name === "useEffect")
                    context.report({ node, messageId: "banned" });
                else if (
                    callee.type === "MemberExpression" &&
                    callee.property?.type === "Identifier" &&
                    callee.property.name === "useEffect"
                )
                    context.report({ node, messageId: "banned" });
            },
        };
    },
};

const primitives = {
    meta: {
        type: "suggestion",
        messages: {
            raw: "Use a primitive from src/ui/primitives/ instead of raw <{{tag}}>.",
        },
    },
    create(context) {
        if (inPrimitives(context.filename)) return {};
        return {
            JSXOpeningElement(node) {
                if (node.name?.type === "JSXIdentifier" && RAW_CONTROLS.has(node.name.name))
                    context.report({ node, messageId: "raw", data: { tag: node.name.name } });
            },
        };
    },
};

const noThirdPartyOrigins = {
    meta: {
        type: "problem",
        messages: {
            origin: "Third-party font/script/CDN origin ({{host}}) is banned; bundle assets locally.",
        },
    },
    create(context) {
        const check = (node, text) => {
            const match = THIRD_PARTY_ORIGINS.exec(text);
            if (match) context.report({ node, messageId: "origin", data: { host: match[1] } });
        };
        return {
            Literal(node) {
                if (typeof node.value === "string") check(node, node.value);
            },
            TemplateElement(node) {
                check(node, node.value.cooked ?? node.value.raw);
            },
        };
    },
};

const testsDir = {
    meta: {
        type: "problem",
        messages: {
            location: "Tests live under tests/ mirroring source, never beside source in src/, worker/, or scripts/.",
        },
    },
    create(context) {
        const file = norm(context.filename);
        if (/(^|\/)tests\//.test(file)) return {};
        if (!/(^|\/)(src|worker|scripts)\/.*\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) return {};
        return {
            Program(node) {
                context.report({ node, messageId: "location" });
            },
        };
    },
};

export default {
    meta: { name: "mistwood" },
    rules: {
        "no-use-effect": noUseEffect,
        primitives,
        "no-third-party-origins": noThirdPartyOrigins,
        "tests-dir": testsDir,
    },
};
