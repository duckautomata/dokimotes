import { useId } from "react";
import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { capitalize } from "../utils/variantSuggestions";

/**
 * A labelled choice between a few short options.
 * @param {object} props
 * @param {string} props.label
 * @param {string[]} props.options
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 */
export default function ChoiceInput({ label, options, value, onChange }) {
    const labelId = useId();

    return (
        <Box>
            <Typography id={labelId} variant="body2" sx={{ color: "text.secondary", mb: 0.75 }}>
                {label}
            </Typography>
            <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={value}
                // Clicking the selected option again reports null, which would leave nothing chosen.
                onChange={(_event, next) => next && onChange(next)}
                aria-labelledby={labelId}
            >
                {options.map((option) => (
                    <ToggleButton key={option} value={option} sx={{ px: 2 }}>
                        {capitalize(option)}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
        </Box>
    );
}
