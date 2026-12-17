import { act, render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Home from "./Home";
import { useAppStore } from "../store/store";

// Mock zustand store
vi.mock("../store/store", () => ({
    useAppStore: vi.fn(),
}));

describe("Home", () => {
    const mockData = [
        {
            emote_id: "test-emote-1",
            name: "Alpha Emote",
            source: "official",
            type: "animated",
            artist: "Artist A",
            tags: ["tag1"],
            image_id: "img1",
            image_ext: ".webp",
        },
        {
            emote_id: "test-emote-2",
            name: "Beta Emote",
            source: "fan-made",
            type: "static",
            artist: "Artist B",
            tags: ["tag2"],
            image_id: "img2",
            image_ext: ".webp",
        },
    ];

    let mockStore;

    beforeEach(() => {
        mockStore = {
            homeSearchText: "",
            homeSetSearchText: vi.fn(),
            homeFilterSource: "All",
            homeSetFilterSource: vi.fn(),
            homeFilterType: "All",
            homeSetFilterType: vi.fn(),
            homeFilterArtist: "All",
            homeSetFilterArtist: vi.fn(),
        };

        useAppStore.mockImplementation((selector) => selector(mockStore));
    });

    it("renders all emotes initially", () => {
        render(
            <MemoryRouter>
                <Home data={mockData} />
            </MemoryRouter>,
        );

        expect(screen.getByAltText("Alpha Emote")).toBeInTheDocument();
        expect(screen.getByAltText("Beta Emote")).toBeInTheDocument();

        // Source and type each list their values + All. The artists only show once that filter is opened.
        expect(screen.getAllByRole("option")).toHaveLength(6);
    });

    it("filters emotes based on search query", () => {
        // Set search text to match only Alpha
        mockStore.homeSearchText = "alpha";

        render(
            <MemoryRouter>
                <Home data={mockData} />
            </MemoryRouter>,
        );

        expect(screen.getByAltText("Alpha Emote")).toBeInTheDocument();
        expect(screen.queryByAltText("Beta Emote")).not.toBeInTheDocument();

        // Clear search button should be visible
        const clearBtn = screen.getByLabelText("Clear search");
        expect(clearBtn).toBeInTheDocument();

        fireEvent.click(clearBtn);
        expect(mockStore.homeSetSearchText).toHaveBeenCalledWith("");
    });

    it("filters emotes based on source", () => {
        // Set filter source to match only fan-made
        mockStore.homeFilterSource = "fan-made";

        render(
            <MemoryRouter>
                <Home data={mockData} />
            </MemoryRouter>,
        );

        expect(screen.queryByAltText("Alpha Emote")).not.toBeInTheDocument();
        expect(screen.getByAltText("Beta Emote")).toBeInTheDocument();
    });

    it("filters emotes based on artist", () => {
        mockStore.homeFilterArtist = "Artist B";

        render(
            <MemoryRouter>
                <Home data={mockData} />
            </MemoryRouter>,
        );

        expect(screen.getByRole("combobox", { name: "Artist" })).toHaveValue("Artist B");
        expect(screen.queryByAltText("Alpha Emote")).not.toBeInTheDocument();
        expect(screen.getByAltText("Beta Emote")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Clear Artist" }));
        expect(mockStore.homeSetFilterArtist).toHaveBeenCalledWith("All");
    });

    it("searches the artists and filters by the one that's picked", () => {
        render(
            <MemoryRouter>
                <Home data={mockData} />
            </MemoryRouter>,
        );

        const artist = screen.getByRole("combobox", { name: "Artist" });
        act(() => artist.focus());
        fireEvent.change(artist, { target: { value: "t b" } });
        const matches = within(screen.getByRole("listbox", { name: "Artist" })).getAllByRole("option");
        expect(matches.map((option) => option.textContent)).toEqual(["Artist B"]);

        fireEvent.click(matches[0]);

        expect(mockStore.homeSetFilterArtist).toHaveBeenCalledWith("Artist B");
    });

    it("collapses variants into a single grouped card with a count badge", () => {
        const groupedData = [
            {
                emote_id: "primary",
                name: "Primary Emote",
                source: "official",
                type: "static",
                artist: "Artist A",
                tags: [],
                image_id: "imgp",
                image_ext: ".webp",
                variant_of: "",
            },
            {
                emote_id: "variant",
                name: "Variant Emote",
                source: "official",
                type: "static",
                artist: "Artist A",
                tags: [],
                image_id: "imgv",
                image_ext: ".webp",
                variant_of: "primary",
            },
        ];

        render(
            <MemoryRouter>
                <Home data={groupedData} />
            </MemoryRouter>,
        );

        // Only the primary renders as a card; the variant is folded into it
        expect(screen.getByAltText("Primary Emote")).toBeInTheDocument();
        expect(screen.queryByAltText("Variant Emote")).not.toBeInTheDocument();
        expect(screen.getByTitle("2 variants in this set")).toHaveTextContent("2");
    });

    it("shows a friendly empty state when the site has no emotes yet", () => {
        render(
            <MemoryRouter>
                <Home data={[]} />
            </MemoryRouter>,
        );

        expect(screen.getByRole("heading", { name: "No emotes yet" })).toBeInTheDocument();
        expect(screen.getByText(/Dokimotes doesn't have any emotes yet/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Suggest the first emote" })).toHaveAttribute("href", "/add");
        // Nothing to search or filter yet
        expect(screen.queryByPlaceholderText("Search by name or tags...")).not.toBeInTheDocument();
        expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    });

    it("keeps the filters, not the empty state, when the filters match nothing", () => {
        mockStore.homeSearchText = "no such emote";

        render(
            <MemoryRouter>
                <Home data={mockData} />
            </MemoryRouter>,
        );

        expect(screen.queryByText("No emotes yet")).not.toBeInTheDocument();
        expect(screen.getByPlaceholderText("Search by name or tags...")).toHaveValue("no such emote");
        expect(screen.queryByAltText("Alpha Emote")).not.toBeInTheDocument();
    });
});
