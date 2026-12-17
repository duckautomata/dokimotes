import { useParams, Link } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Snackbar from "@mui/material/Snackbar";
import Typography from "@mui/material/Typography";
import ArrowBack from "@mui/icons-material/ArrowBack";
import EditOutlined from "@mui/icons-material/EditOutlined";
import ActionButton from "../components/ActionButton";
import VideoIndicator from "../components/VideoIndicator";
import { renderTextWithLinks } from "../utils/textUtils";
import { getVariants } from "../utils/variants";
import { capitalize } from "../utils/variantSuggestions";
import { cdn } from "../config";
import { checkerboard } from "../theme";
import { LOG_ERROR } from "../utils/debug";
import { canCopyImages, copyImage, downloadFile } from "../utils/fileActions";

/**
 * @typedef {import("../store/types").EmoteData} EmoteData
 */

/** One emote of a variant set, linking to its page. */
function VariantThumb({ emote, isActive }) {
    return (
        <Box
            component={Link}
            to={`/view/${emote.emote_id}`}
            role="tab"
            aria-selected={isActive}
            title={emote.name}
            sx={{
                width: 72,
                textDecoration: "none",
                color: isActive ? "primary.main" : "text.secondary",
                "&:hover > :first-of-type": { borderColor: "primary.main" },
            }}
        >
            <Box
                sx={[
                    checkerboard(14),
                    {
                        position: "relative",
                        height: 72,
                        mb: 0.5,
                        border: 2,
                        borderColor: isActive ? "primary.main" : "divider",
                        borderRadius: 1,
                        overflow: "hidden",
                        "& img": { display: "block", width: "100%", height: "100%", objectFit: "contain" },
                    },
                ]}
            >
                <img src={`${cdn}/${emote.image_id}_t.webp`} alt="" loading="lazy" />
                {emote.image_ext === ".mp4" && <VideoIndicator size={24} />}
            </Box>
            <Typography variant="caption" component="div" noWrap sx={{ fontWeight: isActive ? 700 : 400 }}>
                {emote.name}
            </Typography>
        </Box>
    );
}

function Tags({ tags }) {
    return (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {tags.map((tag) => (
                <Chip key={tag} label={tag} size="small" />
            ))}
        </Box>
    );
}

/**
 * @param {Object} props
 * @param {EmoteData[]} props.data
 */
export default function View({ data }) {
    const { emote_id } = useParams();
    const emote = data.find((e) => e.emote_id === emote_id);
    const variants = useMemo(() => getVariants(data, emote), [data, emote]);
    const [copyError, setCopyError] = useState({ open: false, message: "" });
    const [fileSize, setFileSize] = useState(null);
    const [dimensions, setDimensions] = useState(null);

    useEffect(() => {
        if (!emote) return;

        const urlOrig = `${cdn}/${emote.image_id}${emote.image_ext}`;
        let isMounted = true;
        const fetchSize = async () => {
            try {
                const response = await fetch(urlOrig, { method: "HEAD" });
                const contentLength = response.headers.get("content-length");
                if (contentLength && isMounted) {
                    const size = parseInt(contentLength, 10);
                    if (size > 1024 * 1024) {
                        setFileSize((size / (1024 * 1024)).toFixed(2) + " MB");
                    } else if (size > 1024) {
                        setFileSize((size / 1024).toFixed(2) + " KB");
                    } else {
                        setFileSize(size + " B");
                    }
                }
            } catch (e) {
                LOG_ERROR("Failed to fetch file size:", e);
            }
        };

        fetchSize();

        return () => {
            isMounted = false;
            setFileSize(null);
            setDimensions(null);
        };
    }, [emote]);

    const handleImageLoad = (e) => {
        setDimensions(`${e.target.naturalWidth} × ${e.target.naturalHeight}`);
    };

    if (!emote)
        return (
            <Box sx={{ textAlign: "center", py: 6 }}>
                <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
                    Emote not found
                </Typography>
                <Button component={Link} to="/" variant="contained">
                    Return Home
                </Button>
            </Box>
        );

    const imageUrl = `${cdn}/${emote.image_id}_p.webp`;
    const imageUrlOrig = `${cdn}/${emote.image_id}${emote.image_ext}`;

    // Rows of the details table, in order. Any the emote has no value for are left out, except the last two:
    // they're looked up after the page shows, so they hold a dash until then to keep the table from jumping.
    const details = [
        ["Credit", emote.credit && renderTextWithLinks(emote.credit)],
        ["Type", capitalize(emote.type)],
        ["Source", capitalize(emote.source)],
        ["Tags", emote.tags?.length > 0 && <Tags tags={emote.tags} />],
        ["Original format", emote.image_ext?.replace(".", "").toUpperCase()],
        ["Dimensions", dimensions ?? "–"],
        ["Size", fileSize ?? "–"],
    ].filter(([, value]) => value);

    // Each of these resolves to whether it worked, for ActionButton.
    const handleCopyImage = async () => {
        if (!canCopyImages()) {
            setCopyError({ open: true, message: "Copying images is not supported in your browser." });
            return false;
        }
        try {
            await copyImage(imageUrl);
            return true;
        } catch (err) {
            LOG_ERROR("Failed to copy image:", err);
            setCopyError({ open: true, message: "Couldn't copy the image. Try downloading it instead." });
            return false;
        }
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(imageUrl);
            return true;
        } catch (err) {
            LOG_ERROR("Failed to copy link:", err);
            setCopyError({ open: true, message: "Couldn't copy the link." });
            return false;
        }
    };

    const handleDownload = async () => {
        await downloadFile(imageUrlOrig, `${emote.name}${emote.image_ext}`);
        return true;
    };

    const closeCopyError = () => setCopyError((previous) => ({ ...previous, open: false }));

    return (
        <Box sx={{ maxWidth: 960, mx: "auto" }}>
            <Button
                component={Link}
                to="/"
                size="small"
                startIcon={<ArrowBack />}
                sx={{ display: { sm: "none" }, mb: 2, color: "text.secondary" }}
            >
                Back to Gallery
            </Button>

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 380px" },
                    columnGap: 7,
                    rowGap: 5,
                    alignItems: "start",
                }}
            >
                <Box
                    sx={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2.5,
                        textAlign: "center",
                    }}
                >
                    <Box
                        sx={{
                            position: "relative",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            minWidth: "min(340px, 100%)",
                            maxWidth: "min(512px, 100%)",
                            minHeight: { sm: 340 },
                        }}
                    >
                        <Box
                            component="img"
                            src={imageUrl}
                            alt={emote.name}
                            onLoad={handleImageLoad}
                            sx={[
                                checkerboard(),
                                {
                                    display: "block",
                                    width: "100%",
                                    maxHeight: 512,
                                    objectFit: "contain",
                                    borderRadius: 1,
                                },
                            ]}
                        />
                        {emote.image_ext === ".mp4" && <VideoIndicator />}
                    </Box>

                    {variants.length > 1 && (
                        <Box
                            role="tablist"
                            aria-label="Variants in this set"
                            sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.5 }}
                        >
                            {variants.map((v) => (
                                <VariantThumb key={v.emote_id} emote={v} isActive={v.emote_id === emote.emote_id} />
                            ))}
                        </Box>
                    )}

                    <div>
                        <Typography variant="h3" component="h1" sx={{ overflowWrap: "anywhere" }}>
                            {emote.name}
                        </Typography>
                        {emote.artist && (
                            <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
                                Created by{" "}
                                <Box component="span" sx={{ color: "text.primary", fontWeight: 500 }}>
                                    {renderTextWithLinks(emote.artist)}
                                </Box>
                            </Typography>
                        )}
                    </div>

                    {/* Keyed, so a spinner doesn't carry over to the next variant. */}
                    <Box
                        key={emote.emote_id}
                        sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.5 }}
                    >
                        {emote.type !== "animated" && (
                            <ActionButton variant="contained" onClick={handleCopyImage} doneLabel="Copied!">
                                Copy Image
                            </ActionButton>
                        )}
                        <ActionButton variant="outlined" onClick={handleCopyLink} doneLabel="Copied!">
                            Copy Link
                        </ActionButton>
                        <ActionButton variant="outlined" onClick={handleDownload}>
                            Download Image
                        </ActionButton>
                    </Box>
                </Box>

                <section aria-labelledby="emote-details">
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                        <Typography id="emote-details" variant="h6" component="h2">
                            Details
                        </Typography>
                        <Button
                            component={Link}
                            to={`/edit/${emote.emote_id}`}
                            size="small"
                            startIcon={<EditOutlined />}
                        >
                            Suggest Edit
                        </Button>
                    </Box>

                    <Box component="dl" sx={{ m: 0, borderBottom: 1, borderColor: "divider" }}>
                        {details.map(([label, value]) => (
                            <Box
                                key={label}
                                sx={{
                                    display: "grid",
                                    gridTemplateColumns: "116px minmax(0, 1fr)",
                                    gap: 2,
                                    py: 1.25,
                                    borderTop: 1,
                                    borderColor: "divider",
                                }}
                            >
                                <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
                                    {label}
                                </Typography>
                                <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: "anywhere" }}>
                                    {value}
                                </Typography>
                            </Box>
                        ))}
                    </Box>

                    <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
                        <Box component="strong" sx={{ color: "text.primary", fontWeight: 500 }}>
                            For non-commercial use only.
                        </Box>{" "}
                        This site archives this emote for reference and personal use. All rights remain with the
                        original artist
                        {emote.artist ? <> ({renderTextWithLinks(emote.artist)})</> : null}.
                    </Typography>
                </section>
            </Box>

            <Snackbar
                open={copyError.open}
                autoHideDuration={4000}
                onClose={closeCopyError}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity="error" variant="filled" onClose={closeCopyError}>
                    {copyError.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}
