import Box from "@mui/material/Box";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import OutlinedInput from "@mui/material/OutlinedInput";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import useAutocomplete from "@mui/material/useAutocomplete";
import ArrowDropDown from "@mui/icons-material/ArrowDropDown";
import Clear from "@mui/icons-material/Clear";

/**
 * A labelled dropdown whose options are narrowed down by typing. Built on the hook behind MUI's
 * Autocomplete: the component itself would add another 14 kB for popup and tag features this doesn't use.
 * @param {object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {string[]} props.options
 * @param {string | null} props.value - null while nothing is chosen
 * @param {(value: string | null) => void} props.onChange
 * @param {string} props.placeholder - shown while nothing is chosen
 * @param {string} props.noMatchText - shown when no option contains what was typed
 * @param {"small" | "medium"} [props.size]
 */
export default function SearchSelectInput({ id, label, options, value, onChange, placeholder, noMatchText, size, sx }) {
    const {
        getRootProps,
        getInputLabelProps,
        getInputProps,
        getClearProps,
        getPopupIndicatorProps,
        getListboxProps,
        getOptionProps,
        groupedOptions,
        popupOpen,
        setAnchorEl,
    } = useAutocomplete({
        id,
        options,
        value,
        onChange: (_event, next) => onChange(next),
        // Enter picks the best match without arrowing down to it first.
        autoHighlight: true,
    });

    return (
        <Box sx={{ position: "relative", ...sx }}>
            <FormControl fullWidth size={size} {...getRootProps()}>
                <InputLabel shrink {...getInputLabelProps()}>
                    {label}
                </InputLabel>
                <OutlinedInput
                    ref={setAnchorEl}
                    notched
                    label={label}
                    placeholder={placeholder}
                    inputProps={getInputProps()}
                    endAdornment={
                        value === null ? (
                            <IconButton
                                {...getPopupIndicatorProps()}
                                size="small"
                                aria-label={popupOpen ? "Close" : "Open"}
                                sx={{ p: 0.25, transform: popupOpen ? "rotate(180deg)" : "none" }}
                            >
                                <ArrowDropDown />
                            </IconButton>
                        ) : (
                            <IconButton {...getClearProps()} size="small" aria-label={`Clear ${label}`} sx={{ p: 0.5 }}>
                                <Clear fontSize="small" />
                            </IconButton>
                        )
                    }
                    sx={{
                        // Lines the arrow up with the one in a SelectInput.
                        pr: "5px",
                        // Until it's typed in, the placeholder stands for the current choice, like in a SelectInput.
                        "& input:not(:focus)::placeholder": { opacity: 1 },
                        "& input": { textOverflow: "ellipsis" },
                    }}
                />
            </FormControl>
            {popupOpen && (
                <Paper
                    elevation={8}
                    sx={{ position: "absolute", top: "100%", left: 0, right: 0, mt: 0.5, zIndex: "modal" }}
                >
                    {groupedOptions.length > 0 ? (
                        <Box
                            component="ul"
                            {...getListboxProps()}
                            sx={{ m: 0, px: 0, py: 1, maxHeight: "40vh", overflow: "auto", listStyle: "none" }}
                        >
                            {groupedOptions.map((option, index) => {
                                const { key, ...optionProps } = getOptionProps({ option, index });
                                return (
                                    <Box
                                        key={key}
                                        component="li"
                                        {...optionProps}
                                        sx={{
                                            px: 1.75,
                                            py: 0.75,
                                            cursor: "pointer",
                                            overflowWrap: "anywhere",
                                            '&[aria-selected="true"]': { bgcolor: "primary.soft" },
                                            // The hook marks the highlighted option with this class.
                                            "&.Mui-focused": { bgcolor: "action.focus" },
                                        }}
                                    >
                                        {option}
                                    </Box>
                                );
                            })}
                        </Box>
                    ) : (
                        <Typography role="status" sx={{ px: 1.75, py: 1.25, color: "text.secondary" }}>
                            {noMatchText}
                        </Typography>
                    )}
                </Paper>
            )}
        </Box>
    );
}
