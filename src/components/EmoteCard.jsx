import { memo, useState } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import FilterNone from "@mui/icons-material/FilterNone";
import { styled } from "@mui/material/styles";
import { cdn } from "../config";
import { checkerboard } from "../theme";
import VideoIndicator from "./VideoIndicator";

/**
 * @typedef {import("../store/types").EmoteData} EmoteData
 */

/** The edges of two more cards peeking out behind this one, `step` px apart. */
const stackedCards = ({ palette }, step) =>
    [step, step * 2]
        .flatMap((offset) => [
            `${offset}px -${offset}px 0 0 ${palette.background.paper}`,
            `${offset}px -${offset}px 0 1px ${palette.divider}`,
        ])
        .join(", ");

// One styled element for the whole card, since the gallery renders hundreds of them.
const Card = styled(Link, { shouldForwardProp: (prop) => prop !== "isGroup" })(({ theme, isGroup }) => ({
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    aspectRatio: "1",
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    color: theme.palette.text.secondary,
    fontSize: "3rem",
    fontWeight: 700,
    textDecoration: "none",
    ...checkerboard()(theme),
    ...(isGroup && {
        boxShadow: stackedCards(theme, 5),
        // A smaller offset stays within the phone grid's tighter gap.
        [theme.breakpoints.down("sm")]: { boxShadow: stackedCards(theme, 3) },
    }),
    "&:hover": { borderColor: theme.palette.primary.main },
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
    "& > img": {
        width: "100%",
        height: "100%",
        objectFit: "contain",
        borderRadius: theme.shape.borderRadius - 1,
    },
}));

/**
 * EmoteCard component for displaying an Emote.
 *
 * @param {Object} props
 * @param {EmoteData} props.emote the emote to show (the group's primary, when grouped)
 * @param {number} [props.variantCount] total emotes in this variant group; 1 (default) renders a plain card
 */
function EmoteCard({ emote, variantCount = 1 }) {
    const [imageFailed, setImageFailed] = useState(false);
    const isGroup = variantCount > 1;

    return (
        <Card to={`/view/${emote.emote_id}`} isGroup={isGroup} aria-label={imageFailed ? emote.name : undefined}>
            {imageFailed ? (
                emote.name?.charAt(0) || "?"
            ) : (
                <>
                    <img
                        src={`${cdn}/${emote.image_id}_t.webp`}
                        alt={emote.name}
                        loading="lazy"
                        onError={() => setImageFailed(true)}
                    />
                    {emote.image_ext === ".mp4" && <VideoIndicator />}
                </>
            )}

            {isGroup && (
                <Box
                    component="span"
                    title={`${variantCount} variants in this set`}
                    sx={{
                        position: "absolute",
                        right: 6,
                        bottom: 6,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.5,
                        px: 0.75,
                        py: 0.25,
                        borderRadius: 0.5,
                        bgcolor: "primary.main",
                        color: "primary.contrastText",
                        fontSize: "0.8rem",
                        lineHeight: 1.3,
                    }}
                >
                    <FilterNone sx={{ fontSize: 12 }} />
                    {variantCount}
                </Box>
            )}
        </Card>
    );
}

export default memo(EmoteCard);
