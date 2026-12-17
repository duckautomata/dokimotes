import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Close from "@mui/icons-material/Close";
import { checkerboard } from "../theme";
import SelectInput from "./SelectInput";
import TextInput from "./TextInput";

/**
 * An uploaded image in a suggestion form, with the name and type of the emote it will become.
 * @param {object} props
 * @param {{ id: string, name: string, type: string, file_name: string, urls: { preview: string } }} props.emote
 * @param {(patch: { name?: string, type?: string }) => void} props.onChange
 * @param {() => void} props.onRemove
 * @param {string | null} props.busy - "uploading" or "submitting" while the form is working
 * @param {React.ReactNode} [props.children] - extra controls beside the fields
 */
export default function EmoteUploadRow({ emote, onChange, onRemove, busy, children }) {
    return (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
            <Box
                component="img"
                src={emote.urls.preview}
                alt=""
                sx={[checkerboard(14), { width: 64, height: 64, flexShrink: 0, borderRadius: 1, objectFit: "contain" }]}
            />
            {/* On phones the fields take a row of their own, under the image and the buttons. */}
            <Box
                sx={{
                    display: "flex",
                    gap: 1.5,
                    flex: { xs: "1 0 100%", sm: 1 },
                    order: { xs: 1, sm: 0 },
                    minWidth: 0,
                }}
            >
                <TextInput
                    id={`name-${emote.id}`}
                    label="Name"
                    size="small"
                    value={emote.name}
                    onChange={(e) => onChange({ name: e.target.value })}
                    error={!emote.name.trim()}
                    disabled={busy === "submitting"}
                    inputProps={{ maxLength: 100, "aria-label": `Name for ${emote.file_name}` }}
                />
                <SelectInput
                    id={`type-${emote.id}`}
                    label="Type"
                    size="small"
                    value={emote.type}
                    onChange={(e) => onChange({ type: e.target.value })}
                    disabled={!!busy}
                    inputProps={{ "aria-label": `Type for ${emote.file_name}` }}
                    sx={{ width: 130, flexShrink: 0 }}
                >
                    <option value="static">Static</option>
                    <option value="animated">Animated</option>
                </SelectInput>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, ml: "auto" }}>
                {children}
                <IconButton size="small" onClick={onRemove} disabled={!!busy} aria-label={`Remove ${emote.file_name}`}>
                    <Close fontSize="small" />
                </IconButton>
            </Box>
        </Box>
    );
}
