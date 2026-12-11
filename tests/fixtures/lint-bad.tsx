// Intentional lint-rule failures for tests/unit/tools/oxlint-mistwood.test.ts.
import { useEffect } from "preact/hooks";

const FONT_URL = "https://fonts.googleapis.com/css2?family=Outfit";

export function BadFixture() {
    useEffect(() => {
        void FONT_URL;
    }, []);
    return (
        <div>
            <button type="button">Raw</button>
            <input type="text" />
        </div>
    );
}
