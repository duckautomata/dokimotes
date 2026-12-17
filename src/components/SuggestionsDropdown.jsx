import { Suspense, lazy, useState } from "react";
import { Link, useMatch } from "react-router-dom";
import Button from "@mui/material/Button";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";

const HeaderMenu = lazy(() => import("./HeaderMenu"));

const BUTTON_ID = "suggestions-button";
const MENU_ID = "suggestions-menu";

export default function SuggestionsDropdown() {
    const [anchorEl, setAnchorEl] = useState(null);
    const open = Boolean(anchorEl);
    const viewMatch = useMatch("/view/:emote_id");
    const currentEmoteId = viewMatch?.params?.emote_id;

    const items = [
        { to: "/add", primary: "New Emote" },
        currentEmoteId && { to: `/edit/${currentEmoteId}`, primary: "Edit Current Emote" },
        { to: "/suggestion", primary: "General Suggestion" },
        { to: "/my-suggestions", primary: "My Suggestions" },
    ]
        .filter(Boolean)
        .map((item) => ({ key: item.to, component: Link, ...item }));

    return (
        <>
            <Button
                id={BUTTON_ID}
                color="inherit"
                endIcon={<KeyboardArrowDown />}
                aria-haspopup="true"
                aria-controls={open ? MENU_ID : undefined}
                aria-expanded={open}
                onClick={(event) => setAnchorEl(event.currentTarget)}
            >
                Suggestions
            </Button>
            <Suspense fallback={null}>
                <HeaderMenu
                    id={MENU_ID}
                    labelledBy={BUTTON_ID}
                    anchorEl={anchorEl}
                    onClose={() => setAnchorEl(null)}
                    items={items}
                />
            </Suspense>
        </>
    );
}
