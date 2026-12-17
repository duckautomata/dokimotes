import Link from "@mui/material/Link";

/**
 * Renders text, converting URLs into clickable external links.
 *
 * @param {string} text - The input text to process
 * @returns {string|JSX.Element[]} The processed content with link elements
 */
export function renderTextWithLinks(text) {
    if (!text) return text;

    // Regex to match URLs starting with http://, https://, or www.
    const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;

    const parts = text.split(urlRegex);

    return parts.map((part, index) => {
        if (urlRegex.test(part)) {
            const href = part.startsWith("www.") ? `https://${part}` : part;
            return (
                <Link
                    key={index}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    underline="hover"
                    onClick={(e) => e.stopPropagation()} // Prevent triggering parent click handlers
                >
                    {part}
                </Link>
            );
        }
        return part;
    });
}
