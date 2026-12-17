import { useState } from "react";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import SearchSelectInput from "./SearchSelectInput";

const artists = ["Aark22 @aark_22", "Hawa @Smol_DrawingBun", "Orca @0rcazone"];

const renderInput = (initialValue = null) => {
    const onChange = vi.fn();
    const Wrapper = () => {
        const [value, setValue] = useState(initialValue);
        return (
            <SearchSelectInput
                id="artist"
                label="Artist"
                options={artists}
                value={value}
                onChange={(next) => {
                    onChange(next);
                    setValue(next);
                }}
                placeholder="All"
                noMatchText="No artists match"
            />
        );
    };
    render(<Wrapper />);
    return onChange;
};

const input = () => screen.getByRole("combobox", { name: "Artist" });
/** Types like a visitor would: text is only kept while the field has focus. */
const type = (text) => {
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: text } });
};
const shownOptions = () => screen.queryAllByRole("option").map((option) => option.textContent);

describe("SearchSelectInput", () => {
    it("starts closed, with the placeholder standing for no choice", () => {
        renderInput();

        expect(input()).toHaveValue("");
        expect(input()).toHaveAttribute("placeholder", "All");
        expect(input()).toHaveAttribute("aria-expanded", "false");
        expect(shownOptions()).toEqual([]);
    });

    it("lists every option when opened", () => {
        renderInput();

        fireEvent.click(screen.getByRole("button", { name: "Open" }));

        expect(screen.getByRole("listbox", { name: "Artist" })).toBeInTheDocument();
        expect(shownOptions()).toEqual(artists);
    });

    it("narrows the options down to what's typed, anywhere in them and in any case", () => {
        renderInput();

        type("drawingbun");

        expect(shownOptions()).toEqual(["Hawa @Smol_DrawingBun"]);
    });

    it("picks an option when it's clicked", () => {
        const onChange = renderInput();

        type("haw");
        fireEvent.click(screen.getByRole("option"));

        expect(onChange).toHaveBeenCalledExactlyOnceWith("Hawa @Smol_DrawingBun");
        expect(input()).toHaveValue("Hawa @Smol_DrawingBun");
        expect(shownOptions()).toEqual([]);
    });

    it("picks the first match on Enter", () => {
        const onChange = renderInput();

        type("orc");
        fireEvent.keyDown(input(), { key: "Enter" });

        expect(onChange).toHaveBeenCalledExactlyOnceWith("Orca @0rcazone");
    });

    it("says so when nothing matches, and drops the text on leaving", () => {
        const onChange = renderInput();

        type("nobody");
        expect(screen.getByRole("status")).toHaveTextContent("No artists match");

        fireEvent.blur(input());
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
        expect(input()).toHaveValue("");
        expect(onChange).not.toHaveBeenCalled();
    });

    it("clears the choice", () => {
        const onChange = renderInput("Orca @0rcazone");
        expect(input()).toHaveValue("Orca @0rcazone");

        fireEvent.click(screen.getByRole("button", { name: "Clear Artist" }));

        expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
        expect(input()).toHaveValue("");
    });
});
