import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import ChoiceInput from "../components/ChoiceInput";
import ConfirmSubmitModal from "../components/ConfirmSubmitModal";
import EmoteUploadRow from "../components/EmoteUploadRow";
import ImageDropZone from "../components/ImageDropZone";
import Page, { Loading } from "../components/Page";
import SelectInput from "../components/SelectInput";
import SuggestionSent from "../components/SuggestionSent";
import TextInput from "../components/TextInput";
import TurnstileWidget from "../components/TurnstileWidget";
import UnsavedChangesGuard from "../components/UnsavedChangesGuard";
import { fetchPublicConfig, uploadImage, submitSuggestion, validateImageFile } from "../utils/contentApi";
import { saveSuggestionId } from "../utils/suggestionIds";
import { getVariants } from "../utils/variants";
import { nameFromFileName, hasVariantCycle, hasDuplicateNames, capitalize } from "../utils/variantSuggestions";
import { LOG_ERROR } from "../utils/debug";
import { cdn } from "../config";
import { checkerboard } from "../theme";

/**
 * @typedef {import("../store/types").EmoteData} EmoteData
 */

const tagsToText = (tags) => (Array.isArray(tags) ? tags.join(", ") : "");

const parseTags = (text) =>
    text
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

const sameTags = (a, b) => {
    if (a.length !== b.length) return false;
    return a.every((tag, i) => tag === b[i]);
};

// The CSV writes "Unknown" for a blank artist/credit; show those as empty so
// the user isn't asked to delete a placeholder before typing.
const withoutPlaceholder = (value) => (value === "Unknown" ? "" : (value ?? ""));

// Field names as they read in the one-line summary sent with an edit.
const FIELD_LABELS = {
    name: "name",
    artist: "artist",
    credit: "credit",
    type: "type",
    source: "source",
    tags: "tags",
    variant_of: "variant grouping",
};

/** The editable snapshot of one emote in the set. */
const seedMember = (emote) => ({
    name: emote.name ?? "",
    artist: withoutPlaceholder(emote.artist),
    credit: withoutPlaceholder(emote.credit),
    type: emote.type ?? "static",
    source: emote.source ?? "fan-made",
    tagsText: tagsToText(emote.tags),
    variantOf: emote.variant_of ?? "",
    replacement: null,
});

/** A heading over a part of the form that isn't a single field, with an optional line under it. */
function FieldHeading({ children, hint }) {
    return (
        <Box sx={{ mb: 1 }}>
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 500 }}>
                {children}
            </Typography>
            {hint && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {hint}
                </Typography>
            )}
        </Box>
    );
}

/** The emote's picture as it is on the site now. */
function CurrentImage({ emote, sx }) {
    return (
        <Box
            component="img"
            src={`${cdn}/${emote.image_id}_p.webp`}
            alt={`Current ${emote.name}`}
            sx={[
                checkerboard(),
                { display: "block", width: "100%", aspectRatio: "1", objectFit: "contain", borderRadius: 1, ...sx },
            ]}
        />
    );
}

/** Picks which emote of the set the fields below it edit. */
function MemberButton({ member, name, isMain, isChanged, selected, onSelect }) {
    return (
        <ToggleButton
            value={member.emote_id}
            selected={selected}
            color="primary"
            size="small"
            onChange={onSelect}
            sx={{ gap: 1, pl: 0.75, pr: 1.5, maxWidth: 240 }}
        >
            <Box
                component="img"
                src={`${cdn}/${member.image_id}_t.webp`}
                alt=""
                loading="lazy"
                sx={{ width: 28, height: 28, flexShrink: 0, objectFit: "contain" }}
            />
            <Typography component="span" variant="body2" noWrap>
                {name}
            </Typography>
            {isMain && (
                <Typography component="span" variant="body2" sx={{ color: "text.secondary" }}>
                    (main)
                </Typography>
            )}
            {isChanged && (
                <Box
                    component="span"
                    role="img"
                    aria-label="edited"
                    title="Edited"
                    sx={{ width: 8, height: 8, flexShrink: 0, borderRadius: "50%", bgcolor: "primary.main" }}
                />
            )}
        </ToggleButton>
    );
}

/**
 * @param {Object} props
 * @param {EmoteData[]} props.data
 */
export default function EditEmote({ data }) {
    const { emote_id } = useParams();
    const emote = useMemo(() => data.find((e) => e.emote_id === emote_id), [data, emote_id]);
    // Every emote in this variant set, primary first. One suggestion can touch
    // all of them, so the form edits the set rather than a single row.
    const setMembers = useMemo(() => getVariants(data, emote), [data, emote]);

    const [cfg, setCfg] = useState(null);
    const [cfgError, setCfgError] = useState(null);

    const [mode, setMode] = useState("edit");

    // emote_id → editable snapshot (see seedMember).
    const [memberState, setMemberState] = useState({});
    const [activeId, setActiveId] = useState(emote_id);
    const [notes, setNotes] = useState("");
    const [reason, setReason] = useState("");

    // Files wait here until a Turnstile token is available, then upload one at
    // a time. `memberId` is the emote whose image is being replaced, or null
    // when the file is a brand-new variant for the set.
    const [pickedQueue, setPickedQueue] = useState([]); // [{ file, memberId }]
    const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
    // Emotes to add to this set. [{ id, ext, urls, name, type, file_name }]
    const [newVariants, setNewVariants] = useState([]);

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

    useEffect(() => {
        if (!emote) return;
        const seeded = {};
        for (const member of setMembers) seeded[member.emote_id] = seedMember(member);
        setMemberState(seeded);
        setActiveId(emote.emote_id);
        setNewVariants([]);
    }, [emote, setMembers]);

    const headFile = pickedQueue[0]?.file;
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

        const head = pickedQueue[0];
        const token = turnstileToken;
        setBusy("uploading");
        setError(null);

        (async () => {
            try {
                const result = await uploadImage({ token, file: head.file });
                if (head.memberId) {
                    setMemberState((prev) =>
                        prev[head.memberId]
                            ? { ...prev, [head.memberId]: { ...prev[head.memberId], replacement: result } }
                            : prev,
                    );
                } else {
                    setNewVariants((prev) => [
                        ...prev,
                        {
                            ...result,
                            name: nameFromFileName(head.file.name),
                            type: "static",
                            file_name: head.file.name,
                        },
                    ]);
                }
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

    // Diff every member of the set against its original row. Members the user
    // never touched come out with an empty `changes` and no replacement.
    const memberChanges = useMemo(() => {
        const out = {};
        for (const member of setMembers) {
            const state = memberState[member.emote_id];
            if (!state) continue;
            const changes = {};
            if (state.name.trim() !== (member.name ?? "")) changes.name = state.name.trim();
            if (state.artist.trim() !== withoutPlaceholder(member.artist)) changes.artist = state.artist.trim();
            if (state.credit.trim() !== withoutPlaceholder(member.credit)) changes.credit = state.credit.trim();
            if (state.type !== member.type) changes.type = state.type;
            if (state.source !== member.source) changes.source = state.source;
            const newTags = parseTags(state.tagsText);
            if (!sameTags(newTags, member.tags ?? [])) changes.tags = newTags;
            if (state.variantOf !== (member.variant_of ?? "")) changes.variant_of = state.variantOf;
            out[member.emote_id] = { changes, replaceImageId: state.replacement?.id ?? null };
        }
        return out;
    }, [setMembers, memberState]);

    const isMemberChanged = (id) => {
        const entry = memberChanges[id];
        return !!entry && (Object.keys(entry.changes).length > 0 || !!entry.replaceImageId);
    };

    // A re-grouping that makes some emote a variant of itself would break the
    // set, so catch it here rather than shipping it to a reviewer.
    const cycleError = useMemo(() => {
        const parentOf = {};
        for (const row of data) parentOf[row.emote_id] = row.variant_of ?? "";
        for (const member of setMembers) {
            const state = memberState[member.emote_id];
            if (state) parentOf[member.emote_id] = state.variantOf;
        }
        return hasVariantCycle(parentOf);
    }, [data, setMembers, memberState]);

    const allNames = useMemo(
        () => [...setMembers.map((m) => memberState[m.emote_id]?.name ?? ""), ...newVariants.map((v) => v.name)],
        [setMembers, memberState, newVariants],
    );

    if (!emote) {
        return (
            <Page
                back={{ to: "/", label: "Back to Gallery" }}
                title="Emote not found"
                description={
                    <>
                        No emote was found with id <code>{emote_id}</code>.
                    </>
                }
            />
        );
    }

    const back = { to: `/view/${emote.emote_id}`, label: "Back to Emote" };
    const activeMember = setMembers.find((m) => m.emote_id === activeId) ?? emote;
    const activeState = memberState[activeMember.emote_id];
    const changedMemberIds = setMembers.map((m) => m.emote_id).filter(isMemberChanged);

    const editHasMemberChanges = changedMemberIds.length > 0;
    const editHasNewVariants = newVariants.length > 0;
    const missingName =
        setMembers.some((m) => !(memberState[m.emote_id]?.name ?? "").trim()) ||
        newVariants.some((v) => !v.name.trim());
    const duplicateNames = hasDuplicateNames(allNames);

    const canSubmitEdit =
        (editHasMemberChanges || editHasNewVariants) && !missingName && !cycleError && turnstileToken !== null && !busy;
    const canSubmitDelete = reason.trim().length > 0 && turnstileToken !== null && !busy;

    const isDirty =
        !success &&
        (mode === "edit"
            ? editHasMemberChanges || editHasNewVariants || pickedQueue.length > 0 || notes.trim().length > 0
            : reason.trim().length > 0);

    const updateActive = (patch) => {
        setMemberState((prev) =>
            prev[activeMember.emote_id]
                ? { ...prev, [activeMember.emote_id]: { ...prev[activeMember.emote_id], ...patch } }
                : prev,
        );
    };

    const queueFile = (file, memberId) => {
        setError(null);
        setSuccess(null);
        const validationError = validateImageFile(file, cfg);
        if (validationError) {
            setError(validationError);
            return;
        }
        if (memberId) updateActive({ replacement: null });
        setPickedQueue((prev) => [...prev, { file, memberId }]);
    };

    const handleClearQueue = () => {
        if (busy) return;
        setPickedQueue([]);
        setError(null);
    };

    const handleClearReplacement = () => {
        if (busy) return;
        updateActive({ replacement: null });
        setPickedQueue((prev) => prev.filter((entry) => entry.memberId !== activeMember.emote_id));
        setError(null);
    };

    const handleRemoveNewVariant = (id) => {
        if (busy) return;
        setNewVariants((prev) => prev.filter((v) => v.id !== id));
    };

    const handleNewVariantChange = (id, patch) => {
        setNewVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
    };

    const handleResetEdits = () => {
        if (busy) return;
        const seeded = {};
        for (const member of setMembers) seeded[member.emote_id] = seedMember(member);
        setMemberState(seeded);
        setNewVariants([]);
        setPickedQueue([]);
        setNotes("");
        setError(null);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (mode === "edit" ? !canSubmitEdit : !canSubmitDelete) return;
        setError(null);
        setConfirmOpen(true);
    };

    // "Update the name, tags on 'pogduck', update 2 other variants, add 1 new variant"
    const buildEditSummary = (targetFields, otherCount, newCount) => {
        const parts = [];
        if (targetFields.length) parts.push(`update the ${targetFields.join(", ")} on '${emote.name}'`);
        if (otherCount) parts.push(`update ${otherCount} other variant${otherCount === 1 ? "" : "s"}`);
        if (newCount) parts.push(`add ${newCount} new variant${newCount === 1 ? "" : "s"}`);
        if (!parts.length) return `Edit the emote '${emote.name}'`;
        return capitalize(parts.join(", "));
    };

    const performSubmit = async () => {
        setConfirmOpen(false);
        setError(null);

        if (mode === "edit") {
            if (!canSubmitEdit) return;
            setBusy("submitting");
            try {
                const target = memberChanges[emote.emote_id] ?? { changes: {}, replaceImageId: null };
                const payload = {
                    target_id: emote.emote_id,
                    changes: target.changes,
                    notes: notes.trim(),
                };
                if (target.replaceImageId) payload.replace_image_id = target.replaceImageId;

                const otherEdits = setMembers
                    .filter((m) => m.emote_id !== emote.emote_id && isMemberChanged(m.emote_id))
                    .map((m) => {
                        const entry = memberChanges[m.emote_id];
                        const edit = { target_id: m.emote_id, changes: entry.changes };
                        if (entry.replaceImageId) edit.replace_image_id = entry.replaceImageId;
                        return edit;
                    });
                if (otherEdits.length) payload.variant_edits = otherEdits;

                if (newVariants.length) {
                    // New variants hang off the set's primary, which may itself
                    // have been re-pointed by this same suggestion.
                    const primaryId = setMembers[0]?.emote_id ?? emote.emote_id;
                    payload.new_variants = newVariants.map((v) => ({
                        name: v.name.trim(),
                        type: v.type,
                        image_id: v.id,
                        variant_of: primaryId,
                    }));
                }

                const targetFields = Object.keys(target.changes).map((field) => FIELD_LABELS[field] ?? field);
                if (target.replaceImageId) targetFields.push("image");
                const imageIds = [
                    ...(target.replaceImageId ? [target.replaceImageId] : []),
                    ...otherEdits.map((e) => e.replace_image_id).filter(Boolean),
                    ...newVariants.map((v) => v.id),
                ];

                const result = await submitSuggestion({
                    token: turnstileToken,
                    kind: "edit",
                    payload,
                    imageIds,
                    summary: buildEditSummary(targetFields, otherEdits.length, newVariants.length),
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
        } else {
            if (!canSubmitDelete) return;
            setBusy("submitting");
            try {
                const result = await submitSuggestion({
                    token: turnstileToken,
                    kind: "delete",
                    payload: {
                        target_id: emote.emote_id,
                        reason: reason.trim(),
                    },
                    summary: `Remove the emote '${emote.name}'`,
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
        }
    };

    const handleModeChange = (newMode) => {
        if (busy || success) return;
        setMode(newMode);
        setError(null);
    };

    if (cfgError) {
        return (
            <Page back={back}>
                <Alert severity="error">Failed to load suggestion config: {cfgError}</Alert>
            </Page>
        );
    }

    if (!cfg || !activeState) return <Loading>Loading suggestion form…</Loading>;

    if (success) return <SuggestionSent id={success.id} back={back} />;

    const maxMb = (cfg.max_image_bytes / (1024 * 1024)).toFixed(0);
    // An older server reports a single cap; a newer one gives video its own, larger one.
    const maxVideoMb = ((cfg.max_video_bytes ?? cfg.max_image_bytes) / (1024 * 1024)).toFixed(0);
    const sizeHint =
        maxVideoMb === maxMb ? `Up to ${maxMb} MB` : `Images up to ${maxMb} MB, videos up to ${maxVideoMb} MB`;
    const acceptList = (cfg.supported_formats ?? []).map((f) => `.${f}`).join(",");
    const memberIds = new Set(setMembers.map((m) => m.emote_id));
    const otherMembers = setMembers.filter((m) => m.emote_id !== activeMember.emote_id);
    const otherEmotes = data
        .filter((e) => !memberIds.has(e.emote_id))
        .slice()
        .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    // A variant_of pointing at a row that isn't in `data` would otherwise
    // silently blank the select and read as "no parent".
    const danglingParent =
        activeState.variantOf && !data.some((e) => e.emote_id === activeState.variantOf) ? activeState.variantOf : null;

    // The local object URL only ever previews the file at the head of the
    // queue, so hand it to whichever dropzone that file belongs to.
    const headEntry = pickedQueue[0];
    const activeReplacement = activeState.replacement;
    const isUploadingActive = pickedQueue.some((entry) => entry.memberId === activeMember.emote_id);
    const replacementPreview = activeReplacement
        ? activeReplacement.urls.preview
        : headEntry?.memberId === activeMember.emote_id
          ? localPreviewUrl
          : null;
    const newVariantQueueLength = pickedQueue.filter((entry) => !entry.memberId).length;

    let replacementOverlay = null;
    if (isUploadingActive) {
        replacementOverlay = busy === "uploading" ? "Uploading…" : "Waiting for verification…";
    }

    let newVariantOverlay = null;
    if (newVariantQueueLength > 0) {
        if (busy === "uploading") {
            newVariantOverlay = newVariantQueueLength > 1 ? `Uploading… (${newVariantQueueLength} left)` : "Uploading…";
        } else if (turnstileToken === null) {
            newVariantOverlay = "Waiting for verification…";
        }
    }

    return (
        <Page
            back={back}
            title={`Suggest a Change to ${emote.name}`}
            description="An admin reviews every suggestion before anything changes on the site."
        >
            <UnsavedChangesGuard when={isDirty} />
            <ConfirmSubmitModal
                open={confirmOpen}
                title={mode === "delete" ? "Request deletion?" : "Submit edit?"}
                message={
                    mode === "delete" ? (
                        <>
                            Request deletion of <strong>{emote.name}</strong>? An admin will review the request before
                            anything is removed.
                        </>
                    ) : (
                        <>
                            Submit your edit suggestion for <strong>{emote.name}</strong>
                            {changedMemberIds.length > 1 || newVariants.length ? "'s variant set" : ""}?
                        </>
                    )
                }
                confirmLabel={mode === "delete" ? "Request Deletion" : "Submit"}
                danger={mode === "delete"}
                onConfirm={performSubmit}
                onCancel={() => setConfirmOpen(false)}
            />

            <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={mode}
                onChange={(_event, next) => next && handleModeChange(next)}
                aria-label="Kind of change"
                sx={{ mb: 3 }}
            >
                <ToggleButton value="edit" sx={{ px: 2 }}>
                    Edit
                </ToggleButton>
                <ToggleButton value="delete" sx={{ px: 2 }}>
                    Delete
                </ToggleButton>
            </ToggleButtonGroup>

            <Stack component="form" spacing={3} onSubmit={handleSubmit}>
                {mode === "edit" ? (
                    <>
                        {setMembers.length > 1 && (
                            <div>
                                <FieldHeading hint="One suggestion can cover every emote in the set.">
                                    Emote to edit
                                </FieldHeading>
                                <Box
                                    role="group"
                                    aria-label="Emote to edit"
                                    sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}
                                >
                                    {setMembers.map((member, index) => (
                                        <MemberButton
                                            key={member.emote_id}
                                            member={member}
                                            name={memberState[member.emote_id]?.name || member.name}
                                            isMain={index === 0}
                                            isChanged={isMemberChanged(member.emote_id)}
                                            selected={member.emote_id === activeMember.emote_id}
                                            onSelect={() => setActiveId(member.emote_id)}
                                        />
                                    ))}
                                </Box>
                            </div>
                        )}

                        <TextInput
                            id="edit-name"
                            label="Name"
                            required
                            value={activeState.name}
                            onChange={(e) => updateActive({ name: e.target.value })}
                            inputProps={{ maxLength: 100 }}
                        />

                        <TextInput
                            id="edit-artist"
                            label="Artist"
                            value={activeState.artist}
                            onChange={(e) => updateActive({ artist: e.target.value })}
                            inputProps={{ maxLength: 200 }}
                        />

                        <TextInput
                            id="edit-credit"
                            label="Credit"
                            value={activeState.credit}
                            onChange={(e) => updateActive({ credit: e.target.value })}
                            inputProps={{ maxLength: 500 }}
                        />

                        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 4, rowGap: 3 }}>
                            <ChoiceInput
                                label="Type"
                                options={["static", "animated"]}
                                value={activeState.type}
                                onChange={(type) => updateActive({ type })}
                            />
                            <ChoiceInput
                                label="Source"
                                options={["official", "fan-made"]}
                                value={activeState.source}
                                onChange={(source) => updateActive({ source })}
                            />
                        </Box>

                        <TextInput
                            id="edit-tags"
                            label="Tags"
                            helperText="Separate tags with commas"
                            value={activeState.tagsText}
                            onChange={(e) => updateActive({ tagsText: e.target.value })}
                        />

                        <SelectInput
                            id="edit-variant-of"
                            label="Variant of"
                            helperText="The main emote this one is grouped under"
                            value={activeState.variantOf}
                            onChange={(e) => updateActive({ variantOf: e.target.value })}
                            disabled={!!busy}
                        >
                            <option value="">None (a main emote)</option>
                            {danglingParent && <option value={danglingParent}>{danglingParent} (unknown emote)</option>}
                            {otherMembers.length > 0 && (
                                <optgroup label="This set">
                                    {otherMembers.map((m) => (
                                        <option key={m.emote_id} value={m.emote_id}>
                                            {m.name}
                                        </option>
                                    ))}
                                </optgroup>
                            )}
                            <optgroup label="All other emotes">
                                {otherEmotes.map((e) => (
                                    <option key={e.emote_id} value={e.emote_id}>
                                        {e.name}
                                    </option>
                                ))}
                            </optgroup>
                        </SelectInput>

                        <div>
                            <FieldHeading hint={sizeHint}>Image</FieldHeading>
                            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 2 }}>
                                <div>
                                    <CurrentImage emote={activeMember} />
                                    <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
                                        Current
                                    </Typography>
                                </div>
                                <div>
                                    <ImageDropZone
                                        accept={acceptList}
                                        onSelect={(file) => queueFile(file, activeMember.emote_id)}
                                        previewSrc={replacementPreview}
                                        overlay={replacementOverlay}
                                        onClear={handleClearReplacement}
                                        clearable={!!activeReplacement}
                                        placeholder="Replace image"
                                        disabled={busy === "submitting"}
                                        sx={{ aspectRatio: "1" }}
                                    />
                                    {activeReplacement && (
                                        <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
                                            Replacement
                                        </Typography>
                                    )}
                                </div>
                            </Box>
                        </div>

                        <div>
                            <FieldHeading
                                hint={`Grouped under ${memberState[setMembers[0]?.emote_id]?.name || setMembers[0]?.name}`}
                            >
                                New variants
                            </FieldHeading>
                            {newVariants.length > 0 && (
                                <Stack spacing={1.5} divider={<Divider flexItem />} sx={{ mb: 2 }}>
                                    {newVariants.map((v) => (
                                        <EmoteUploadRow
                                            key={v.id}
                                            emote={v}
                                            onChange={(patch) => handleNewVariantChange(v.id, patch)}
                                            onRemove={() => handleRemoveNewVariant(v.id)}
                                            busy={busy}
                                        />
                                    ))}
                                </Stack>
                            )}
                            <ImageDropZone
                                accept={acceptList}
                                multiple
                                onSelect={(file) => queueFile(file, null)}
                                previewSrc={headEntry && !headEntry.memberId ? localPreviewUrl : null}
                                overlay={newVariantOverlay}
                                onClear={handleClearQueue}
                                clearable={newVariantQueueLength > 0 && !busy}
                                placeholder="Add variants"
                                disabled={busy === "submitting"}
                                sx={{ height: 96 }}
                            />
                        </div>

                        <TextInput
                            id="edit-notes"
                            label="Notes for the reviewer"
                            multiline
                            minRows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            inputProps={{ maxLength: 2000 }}
                        />

                        {cycleError && (
                            <Alert severity="error">
                                That grouping loops back on itself: an emote would end up a variant of itself. Pick a
                                different &quot;Variant of&quot;.
                            </Alert>
                        )}
                        {missingName && <Alert severity="error">Every emote needs a name.</Alert>}
                        {!missingName && duplicateNames && (
                            <Alert severity="info">Two emotes in this set have the same name.</Alert>
                        )}
                    </>
                ) : (
                    <>
                        <CurrentImage emote={emote} sx={{ width: 200 }} />
                        <TextInput
                            id="delete-reason"
                            label="Reason"
                            helperText={
                                setMembers.length > 1
                                    ? "Only this emote would be removed. If the rest of its set should go too, say so here."
                                    : undefined
                            }
                            required
                            multiline
                            minRows={3}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="e.g. duplicate of another emote, violates guidelines, …"
                            inputProps={{ maxLength: 2000 }}
                        />
                    </>
                )}

                {cfg.turnstile_enabled !== false && (
                    <TurnstileWidget
                        siteKey={cfg.turnstile_site_key}
                        onToken={setTurnstileToken}
                        resetRef={turnstileResetRef}
                    />
                )}

                {error && <Alert severity="error">{error}</Alert>}

                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
                    {mode === "edit" ? (
                        <>
                            <Button
                                type="submit"
                                variant="contained"
                                size="large"
                                loading={busy === "submitting"}
                                loadingPosition="start"
                                disabled={!canSubmitEdit}
                            >
                                {busy === "submitting" ? "Submitting…" : "Submit Edit"}
                            </Button>
                            <Button
                                size="large"
                                color="inherit"
                                onClick={handleResetEdits}
                                disabled={!!busy || (!editHasMemberChanges && !editHasNewVariants)}
                            >
                                Reset Changes
                            </Button>
                        </>
                    ) : (
                        <Button
                            type="submit"
                            variant="contained"
                            color="error"
                            size="large"
                            loading={busy === "submitting"}
                            loadingPosition="start"
                            disabled={!canSubmitDelete}
                        >
                            {busy === "submitting" ? "Submitting…" : "Request Deletion"}
                        </Button>
                    )}
                </Box>
            </Stack>
        </Page>
    );
}
