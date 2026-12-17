import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Box from "@mui/material/Box";
import { loadEmoteData } from "./utils/dataLoader";
import { site } from "./site";
import DataLoadError from "./components/DataLoadError";
import { Loading } from "./components/Page";
import TopNav from "./components/TopNav";

// Starts loading as soon as the app renders, so it's already here when a new build replaces its file.
const UpdateAlert = lazy(() => import("./components/UpdateAlert"));

export default function App() {
    const location = useLocation();

    useLayoutEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }, [location.pathname]);

    // null until emotes.csv has loaded. An empty array is a loaded site with no emotes yet.
    const [data, setData] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [loadAttempt, setLoadAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        loadEmoteData()
            .then((rows) => {
                if (!cancelled) setData(rows);
            })
            .catch((error) => {
                if (!cancelled) setLoadError(error);
            });
        return () => {
            cancelled = true;
        };
    }, [loadAttempt]);

    const retryLoad = () => {
        setLoadError(null);
        setLoadAttempt((attempt) => attempt + 1);
    };

    if (loadError) return <DataLoadError error={loadError} onRetry={retryLoad} />;

    if (!data) return <Loading sx={{ minHeight: "100vh", py: 0 }}>{`Loading ${site.title}...`}</Loading>;

    return (
        <>
            <Suspense fallback={null}>
                <UpdateAlert />
            </Suspense>
            <TopNav />
            <Box
                component="main"
                sx={{ maxWidth: 1400, mx: "auto", px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 4 }, boxSizing: "border-box" }}
            >
                <Suspense fallback={<Loading>Loading…</Loading>}>
                    <Outlet context={{ data }} />
                </Suspense>
            </Box>
        </>
    );
}
