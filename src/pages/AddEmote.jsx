import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ChoiceInput from "../components/ChoiceInput";
import TurnstileWidget from "../components/TurnstileWidget";
import ImageDropZone from "../components/ImageDropZone";
import UnsavedChangesGuard from "../components/UnsavedChangesGuard";
import ConfirmSubmitModal from "../components/ConfirmSubmitModal";
import EmoteUploadRow from "../components/EmoteUploadRow";
import Page, { Loading } from "../components/Page";
import SuggestionSent from "../components/SuggestionSent";
import TextInput from "../components/TextInput";
import { fetchPublicConfig, uploadImage, submitSuggestion, validateImageFile } from "../utils/contentApi";
import { saveSuggestionId } from "../utils/suggestionIds";
import { nameFromFileName, hasDuplicateNames, pluralVariants } from "../utils/variantSuggestions";
import { LOG_ERROR } from "../utils/debug";

const BACK = { to: "/", label: "Back to Gallery" };

export default function AddEmote() {
    const [cfg, setCfg] = useState(null);
    const [cfgError, setCfgError] = useState(null);

    // Artist, credit, source and tags describe the whole set: variants of the
    // same emote share them. Name, type and image are per-emote, edited on the
    // rows below.
    const [artist, setArtist] = useState("");
    const [credit, setCredit] = useState("");
    const [source, setSource] = useState("fan-made");
    const [tagsText, setTagsText] = useState("");
    const [notes, setNotes] = useState("");

    // Files wait here until a Turnstile token is available, then upload one at
    // a time (each upload spends the token, so the widget is reset after each).
    const [pickedQueue, setPickedQueue] = useState([]);
    const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
    // The set being proposed, in order: index 0 is the main emote, the rest
    // become its variants. [{ id, ext, urls, name, type, file_name }]
    const [emotes, setEmotes] = useState([]);

    const [turnstileToken, setTurnstileToken] = useState(null);
    const turnstileResetRef = useRef(null);
    const isUploadingRef = useRef(false);

    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    useEffect(() => {
        fetchPublicConfig()
            .then(setCfg)
            .catch((err) => {
                LOG_ERROR("Failed to fetch public config", err);
                setCfgError(err.message);
            });
    }, []);

    useEffect(() => {
        if (cfg && cfg.turnstile_enabled === false) {
            setTurnstileToken("");
        }
    }, [cfg]);

    const headFile = pickedQueue[0];
    useEffect(() => {
        if (!headFile) {
            setLocalPreviewUrl(null);
            return undefined;
        }
        const url = URL.createObjectURL(headFile);
        setLocalPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [headFile]);

    useEffect(() => {
        if (pickedQueue.length === 0 || turnstileToken === null || busy) return;
        if (isUploadingRef.current) return;
        isUploadingRef.current = true;

        const file = pickedQueue[0];
        const token = turnstileToken;
        setBusy("uploading");
        setError(null);

        (async () => {
            try {
                const result = await uploadImage({ token, file });
                setEmotes((prev) => [
                    ...prev,
                    { ...result, name: nameFromFileName(file.name), type: "static", file_name: file.name },
                ]);
                setPickedQueue((prev) => prev.slice(1));
            } catch (err) {
                LOG_ERROR("Upload failed", err);
                setError(`Upload failed: ${err.message}`);
                setPickedQueue((prev) => prev.slice(1)); // skip the failed one
            } finally {
                isUploadingRef.current = false;
                setBusy(null);
                turnstileResetRef.current?.();
            }
        })();
    }, [pickedQueue, turnstileToken, busy]);

    const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

    const main = emotes[0];
    const variants = emotes.slice(1);
    const missingName = emotes.some((e) => !e.name.trim());
    const duplicateNames = hasDuplicateNames(emotes.map((e) => e.name));

    const canSubmit = emotes.length > 0 && !missingName && turnstileToken !== null && !busy;
    const isDirty =
        !success &&
        (artist.trim().length > 0 ||
            credit.trim().length > 0 ||
            tagsText.trim().length > 0 ||
            notes.trim().length > 0 ||
            pickedQueue.length > 0 ||
            emotes.length > 0);

    const handleFileSelected = (file) => {
        setError(null);
        setSuccess(null);
        const validationError = validateImageFile(file, cfg);
        if (validationError) {
            setError(validationError);
            return;
        }
        setPickedQueue((prev) => [...prev, file]);
    };

    const handleClearQueue = () => {
        if (busy) return;
        setPickedQueue([]);
        setError(null);
    };

    const handleRemove = (id) => {
        if (busy) return;
        setEmotes((prev) => prev.filter((e) => e.id !== id));
    };

    const handleEmoteChange = (id, patch) => {
        setEmotes((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    };

    // Primacy is encoded by position, so promoting a row moves it to the front
    // and the list visibly reorders.
    const handleMakeMain = (id) => {
        if (busy) return;
        setEmotes((prev) => {
            const picked = prev.find((e) => e.id === id);
            if (!picked) return prev;
            return [picked, ...prev.filter((e) => e.id !== id)];
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!canSubmit) return;
        setError(null);
        setConfirmOpen(true);
    };

    const performSubmit = async () => {
        setConfirmOpen(false);
        if (!canSubmit) return;
        setError(null);
        setBusy("submitting");
        try {
            const payload = {
                name: main.name.trim(),
                artist: artist.trim(),
                credit: credit.trim(),
                type: main.type,
                source,
                tags,
                notes: notes.trim(),
                image_id: main.id,
            };
            if (variants.length > 0) {
                payload.variants = variants.map((v) => ({
                    name: v.name.trim(),
                    type: v.type,
                    image_id: v.id,
                }));
            }
            const result = await submitSuggestion({
                token: turnstileToken,
                kind: "new",
                payload,
                imageIds: emotes.map((e) => e.id),
                summary: variants.length
                    ? `Add the emote '${payload.name}' with ${pluralVariants(variants.length)}`
                    : `Add the emote '${payload.name}'`,
            });
            saveSuggestionId(result.id);
            setSuccess(result);
        } catch (err) {
            LOG_ERROR("Submit failed", err);
            setError(`Submission failed: ${err.message}`);
        } finally {
            setBusy(null);
            turnstileResetRef.current?.();
        }
    };

    if (cfgError) {
        return (
            <Page back={BACK}>
                <Alert severity="error">Failed to load suggestion config: {cfgError}</Alert>
            </Page>
        );
    }

    if (!cfg) return <Loading>Loading suggestion form…</Loading>;

    if (success) return <SuggestionSent id={success.id} back={BACK} />;

    const maxMb = (cfg.max_image_bytes / (1024 * 1024)).toFixed(0);
    // An older server reports a single cap; a newer one gives video its own, larger one.
    const maxVideoMb = ((cfg.max_video_bytes ?? cfg.max_image_bytes) / (1024 * 1024)).toFixed(0);
    const sizeHint =
        maxVideoMb === maxMb ? `Up to ${maxMb} MB` : `Images up to ${maxMb} MB, videos up to ${maxVideoMb} MB`;
    const acceptList = (cfg.supported_formats ?? []).map((f) => `.${f}`).join(",");

    let dropzoneOverlay = null;
    if (busy === "uploading") {
        dropzoneOverlay = pickedQueue.length > 1 ? `Uploading… (${pickedQueue.length} left)` : "Uploading…";
    } else if (pickedQueue.length > 0 && turnstileToken === null) {
        dropzoneOverlay = "Waiting for verification…";
    }

    return (
        <Page
            back={BACK}
            title="Suggest a New Emote"
            description="Add one emote, or several images to suggest a set of variants. An admin checks it before it's added to the archive."
        >
            <UnsavedChangesGuard when={isDirty} />
            <ConfirmSubmitModal
                open={confirmOpen}
                title="Submit suggestion?"
                message={
                    variants.length ? (
                        <>
                            Submit <strong>{main?.name.trim()}</strong> and its {pluralVariants(variants.length)} for
                            review?
                        </>
                    ) : (
                        <>
                            Submit the new emote <strong>{main?.name.trim()}</strong> for review?
                        </>
                    )
                }
                confirmLabel="Submit"
                onConfirm={performSubmit}
                onCancel={() => setConfirmOpen(false)}
            />

            <Stack component="form" spacing={3} onSubmit={handleSubmit}>
                {emotes.length > 0 && (
                    <Stack spacing={1.5} divider={<Divider flexItem />}>
                        {emotes.map((e, index) => (
                            <EmoteUploadRow
                                key={e.id}
                                emote={e}
                                onChange={(patch) => handleEmoteChange(e.id, patch)}
                                onRemove={() => handleRemove(e.id)}
                                busy={busy}
                            >
                                {index > 0 ? (
                                    <Button size="small" onClick={() => handleMakeMain(e.id)} disabled={!!busy}>
                                        Make main
                                    </Button>
                                ) : (
                                    variants.length > 0 && (
                                        <Chip
                                            size="small"
                                            label="Main"
                                            title="The other emotes are grouped under this one"
                                        />
                                    )
                                )}
                            </EmoteUploadRow>
                        ))}
                    </Stack>
                )}

                <div>
                    <ImageDropZone
                        accept={acceptList}
                        multiple
                        onSelect={handleFileSelected}
                        previewSrc={localPreviewUrl}
                        overlay={dropzoneOverlay}
                        onClear={handleClearQueue}
                        clearable={pickedQueue.length > 0 && !busy}
                        placeholder={emotes.length ? "Add another variant" : "Drop images here, or click to browse"}
                        disabled={busy === "submitting"}
                        sx={{ height: emotes.length ? 96 : 200 }}
                    />
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.75 }}>
                        {(cfg.supported_formats ?? []).join(", ")}. {sizeHint}.
                    </Typography>
                </div>

                {missingName && <Alert severity="error">Every emote needs a name.</Alert>}
                {!missingName && duplicateNames && (
                    <Alert severity="info">Two emotes in this set have the same name.</Alert>
                )}

                <TextInput
                    id="add-artist"
                    label="Artist"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    inputProps={{ maxLength: 200 }}
                />

                <TextInput
                    id="add-credit"
                    label="Credit"
                    helperText="Where the emote is from, such as a link to the artist's post"
                    value={credit}
                    onChange={(e) => setCredit(e.target.value)}
                    inputProps={{ maxLength: 500 }}
                />

                <ChoiceInput label="Source" options={["official", "fan-made"]} value={source} onChange={setSource} />

                <TextInput
                    id="add-tags"
                    label="Tags"
                    helperText="Separate tags with commas"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="happy, dance, cute"
                />

                <TextInput
                    id="add-notes"
                    label="Notes for the reviewer"
                    multiline
                    minRows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    inputProps={{ maxLength: 2000 }}
                />

                {cfg.turnstile_enabled !== false && (
                    <TurnstileWidget
                        siteKey={cfg.turnstile_site_key}
                        onToken={setTurnstileToken}
                        resetRef={turnstileResetRef}
                    />
                )}

                {error && <Alert severity="error">{error}</Alert>}

                <Box>
                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        loading={busy === "submitting"}
                        loadingPosition="start"
                        disabled={!canSubmit}
                    >
                        {busy === "submitting" ? "Submitting…" : "Submit Suggestion"}
                    </Button>
                </Box>
            </Stack>
        </Page>
    );
}
