import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MemoryRouter } from "react-router-dom";
import EmoteCard from "./EmoteCard";
import { cdn } from "../config";

describe("EmoteCard", () => {
    const mockEmote = {
        emote_id: "test-id",
        name: "Test Emote",
        image_id: "test-img",
        image_ext: ".webp",
        source: "official",
        type: "static",
        artist: "Test Artist",
        credit: "Test Credit",
        tags: ["test1", "test2"],
    };

    const renderWithRouter = (ui) => {
        return render(<MemoryRouter>{ui}</MemoryRouter>);
    };

    it("renders image correctly and links to view page", () => {
        renderWithRouter(<EmoteCard emote={mockEmote} />);

        const link = screen.getByRole("link");
        expect(link).toHaveAttribute("href", "/view/test-id");

        const img = screen.getByAltText("Test Emote");
        expect(img).toBeInTheDocument();
        expect(img).toHaveAttribute("src", `${cdn}/test-img_t.webp`);
        expect(img).toHaveAttribute("loading", "lazy");
    });

    it("renders video indicator when image_ext is .mp4", () => {
        const mp4Emote = { ...mockEmote, image_ext: ".mp4" };
        renderWithRouter(<EmoteCard emote={mp4Emote} />);

        expect(screen.getByTestId("video-indicator")).toBeInTheDocument();
    });

    it("does not render video indicator for non-mp4 files", () => {
        renderWithRouter(<EmoteCard emote={mockEmote} />);

        expect(screen.queryByTestId("video-indicator")).not.toBeInTheDocument();
    });

    it("renders a variant badge with the count when part of a group", () => {
        renderWithRouter(<EmoteCard emote={mockEmote} variantCount={3} />);

        expect(screen.getByTitle("3 variants in this set")).toHaveTextContent("3");
    });

    it("does not render a variant badge for a standalone emote", () => {
        renderWithRouter(<EmoteCard emote={mockEmote} />);

        expect(screen.queryByTitle(/variants in this set/)).not.toBeInTheDocument();
    });

    it("shows the emote's first letter when its image fails to load", () => {
        renderWithRouter(<EmoteCard emote={mockEmote} />);
        const link = screen.getByRole("link", { name: "Test Emote" });
        expect(link).toHaveTextContent(/^$/);

        fireEvent.error(screen.getByAltText("Test Emote"));

        expect(screen.queryByAltText("Test Emote")).not.toBeInTheDocument();
        expect(link).toHaveTextContent(/^T$/);
        // The link is still named after the emote, not its initial.
        expect(link).toHaveAccessibleName("Test Emote");
    });
});
