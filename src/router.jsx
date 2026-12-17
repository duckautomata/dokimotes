// oxlint-disable react/only-export-components
import { createBrowserRouter, useOutletContext } from "react-router-dom";
import App from "./App.jsx";
import Home from "./pages/Home";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import { lazyPage } from "./utils/lazyPage";

// Only the gallery is in the first download. The other pages load when they're visited.
const View = lazyPage(() => import("./pages/View"));
const AddEmote = lazyPage(() => import("./pages/AddEmote"));
const EditEmote = lazyPage(() => import("./pages/EditEmote"));
const Suggestion = lazyPage(() => import("./pages/Suggestion"));
const SuggestionStatus = lazyPage(() => import("./pages/SuggestionStatus"));

const HomeRoute = () => {
    const { data } = useOutletContext();
    return <Home data={data} />;
};

const ViewRoute = () => {
    const { data } = useOutletContext();
    return <View data={data} />;
};

const EditEmoteRoute = () => {
    const { data } = useOutletContext();
    return <EditEmote data={data} />;
};

export const router = createBrowserRouter(
    [
        {
            path: "/",
            element: <App />,
            errorElement: <RouteErrorBoundary />,
            children: [
                { index: true, element: <HomeRoute />, errorElement: <RouteErrorBoundary /> },
                { path: "view/:emote_id", element: <ViewRoute />, errorElement: <RouteErrorBoundary /> },
                { path: "add", element: <AddEmote />, errorElement: <RouteErrorBoundary /> },
                { path: "edit/:emote_id", element: <EditEmoteRoute />, errorElement: <RouteErrorBoundary /> },
                { path: "suggestion", element: <Suggestion />, errorElement: <RouteErrorBoundary /> },
                { path: "my-suggestions", element: <SuggestionStatus />, errorElement: <RouteErrorBoundary /> },
            ],
        },
    ],
    { basename: import.meta.env.BASE_URL },
);
