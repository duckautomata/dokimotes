import { useMemo } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import OutlinedInput from "@mui/material/OutlinedInput";
import Typography from "@mui/material/Typography";
import Clear from "@mui/icons-material/Clear";
import Search from "@mui/icons-material/Search";
import EmoteCard from "../components/EmoteCard";
import SearchSelectInput from "../components/SearchSelectInput";
import SelectInput from "../components/SelectInput";
import { useAppStore } from "../store/store";
import { buildGroups } from "../utils/variants";
import { capitalize } from "../utils/variantSuggestions";
import { site } from "../site";

/**
 * @typedef {import("../store/types").EmoteData} EmoteData
 */

/**
 * @param {Object} props
 * @param {EmoteData[]} props.data
 */
export default function Home({ data }) {
    const searchQuery = useAppStore((state) => state.homeSearchText);
    const setSearchQuery = useAppStore((state) => state.homeSetSearchText);
    const filterSource = useAppStore((state) => state.homeFilterSource);
    const setFilterSource = useAppStore((state) => state.homeSetFilterSource);
    const filterType = useAppStore((state) => state.homeFilterType);
    const setFilterType = useAppStore((state) => state.homeSetFilterType);
    const filterArtist = useAppStore((state) => state.homeFilterArtist);
    const setFilterArtist = useAppStore((state) => state.homeSetFilterArtist);

    const { sources, types, artists } = useMemo(() => {
        const uniqueSources = new Set();
        const uniqueTypes = new Set();
        const uniqueArtists = new Set();

        data.forEach((emote) => {
            if (emote.source) uniqueSources.add(emote.source);
            if (emote.type) uniqueTypes.add(emote.type);
            if (emote.artist) uniqueArtists.add(emote.artist);
        });

        return {
            sources: ["All", ...Array.from(uniqueSources).sort()],
            types: ["All", ...Array.from(uniqueTypes).sort()],
            artists: Array.from(uniqueArtists).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())),
        };
    }, [data]);

    const groups = useMemo(() => buildGroups(data), [data]);

    // A group matches when any of its variants matches, so a set whose primary
    // is static but has an animated variant still shows under Type = Animated.
    const matchesEmote = (emote) => {
        const matchesSource = filterSource === "All" || emote.source === filterSource;
        const matchesType = filterType === "All" || emote.type === filterType;
        const matchesArtist = filterArtist === "All" || emote.artist === filterArtist;

        if (!matchesSource || !matchesType || !matchesArtist) return false;

        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        return (
            emote.name.toLowerCase().includes(query) ||
            (emote.tags && emote.tags.some((tag) => tag.toLowerCase().includes(query)))
        );
    };

    const filteredGroups = groups.filter((group) => group.variants.some(matchesEmote));

    const isFiltered = filterSource !== "All" || filterType !== "All" || filterArtist !== "All";

    // The CSV loaded but has no rows yet (e.g. a brand-new site). Filters have nothing to work on.
    if (data.length === 0) {
        return (
            <Box sx={{ maxWidth: 520, mx: "auto", mt: 4, textAlign: "center" }}>
                <Typography variant="h4" component="h2" sx={{ mb: 1 }}>
                    No emotes yet
                </Typography>
                <Typography sx={{ color: "text.secondary", mb: 3 }}>
                    {site.title} doesn&apos;t have any emotes yet. Know one of {site.name}&apos;s emotes that belongs
                    here?
                </Typography>
                <Button component={Link} to="/add" variant="contained">
                    Suggest the first emote
                </Button>
            </Box>
        );
    }

    return (
        <>
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: {
                        xs: "repeat(2, minmax(0, 1fr))",
                        md: `minmax(0, 1fr) 130px 130px 240px ${isFiltered ? "auto" : ""}`,
                    },
                    gap: 1.5,
                    mb: 4,
                }}
            >
                <OutlinedInput
                    size="small"
                    placeholder="Search by name or tags..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    inputProps={{ "aria-label": "Search by name or tags" }}
                    startAdornment={<Search fontSize="small" sx={{ mr: 1, color: "text.secondary" }} />}
                    endAdornment={
                        searchQuery && (
                            <IconButton
                                size="small"
                                edge="end"
                                onClick={() => setSearchQuery("")}
                                aria-label="Clear search"
                            >
                                <Clear fontSize="small" />
                            </IconButton>
                        )
                    }
                    sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}
                />
                <SelectInput
                    id="source-filter"
                    label="Source"
                    size="small"
                    value={filterSource}
                    onChange={(e) => setFilterSource(e.target.value)}
                >
                    {sources.map((source) => (
                        <option key={source} value={source}>
                            {capitalize(source)}
                        </option>
                    ))}
                </SelectInput>
                <SelectInput
                    id="type-filter"
                    label="Type"
                    size="small"
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                >
                    {types.map((type) => (
                        <option key={type} value={type}>
                            {capitalize(type)}
                        </option>
                    ))}
                </SelectInput>
                <SearchSelectInput
                    id="artist-filter"
                    label="Artist"
                    size="small"
                    options={artists}
                    value={filterArtist === "All" ? null : filterArtist}
                    onChange={(artist) => setFilterArtist(artist ?? "All")}
                    placeholder="All"
                    noMatchText="No artists match"
                    sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}
                />
                {isFiltered && (
                    <Button
                        onClick={() => {
                            setFilterSource("All");
                            setFilterType("All");
                            setFilterArtist("All");
                        }}
                        sx={{ gridColumn: { xs: "1 / -1", md: "auto" }, whiteSpace: "nowrap" }}
                    >
                        Reset Filters
                    </Button>
                )}
            </Box>

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "repeat(3, 1fr)", sm: "repeat(auto-fill, minmax(120px, 1fr))" },
                    gap: { xs: 1.5, sm: 3 },
                    "@media (max-width: 400px)": { gridTemplateColumns: "repeat(2, 1fr)" },
                }}
            >
                {filteredGroups.map((group) => (
                    <EmoteCard
                        key={group.primary.emote_id}
                        emote={group.primary}
                        variantCount={group.variants.length}
                    />
                ))}
            </Box>
        </>
    );
}
