
import { db } from "../db/database.js";

const LETTERS = 26;
const MAX_NUMBER = 9999;
const TOTAL_PREFIXES = LETTERS * LETTERS * LETTERS;

function prefixToNumber(prefix: string): number {
    return (
        (prefix.charCodeAt(0) - 65) * 26 * 26 +
        (prefix.charCodeAt(1) - 65) * 26 +
        (prefix.charCodeAt(2) - 65)
    );
}

function numberToPrefix(number: number): string {
    const first = Math.floor(number / 676);
    const second = Math.floor((number % 676) / 26);
    const third = number % 26;

    return String.fromCharCode(65 + first, 65 + second, 65 + third);
}

export function generateUserCode(): string {
    const createUserCode = db.transaction(() => {
        const lastUser = db
            .prepare(`
                SELECT user_code
                FROM users
                WHERE user_code GLOB '[A-Z][A-Z][A-Z][0-9][0-9][0-9][0-9]'
                ORDER BY user_code DESC
                LIMIT 1
            `)
            .get() as { user_code: string } | undefined;

        let prefixNumber = 0;
        let number = 1;

        if (lastUser) {
            prefixNumber = prefixToNumber(lastUser.user_code.slice(0, 3));
            number = Number(lastUser.user_code.slice(3)) + 1;

            if (number > MAX_NUMBER) {
                prefixNumber += 1;
                number = 1;
            }
        }

        if (prefixNumber >= TOTAL_PREFIXES) {
            throw new Error(
                "All user codes from AAA0001 to ZZZ9999 are exhausted."
            );
        }

        return `${numberToPrefix(prefixNumber)}${String(number).padStart(4, "0")}`;
    });

    return createUserCode();
}

export function createUser(
    fullName: string | null = null
): { id: number; user_code: string } {
    const userCode = generateUserCode();
    const result = db
        .prepare(`
            INSERT INTO users (user_code, full_name)
            VALUES (?, ?)
        `)
        .run(userCode, fullName);

    return {
        id: Number(result.lastInsertRowid),
        user_code: userCode
    };
}
