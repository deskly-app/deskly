import { Palette } from "lucide-react"
import { Button } from "@/components/ui/button"
import { APP_THEMES, isAppThemeId, useTheme } from "../components/theme-provider"

export function ModeToggle() {
    const { theme, setTheme } = useTheme()

    const cycleTheme = () => {
        const currentIndex = isAppThemeId(theme)
            ? APP_THEMES.findIndex((t) => t.id === theme)
            : 0
        const nextTheme = APP_THEMES[(currentIndex + 1) % APP_THEMES.length]
        setTheme(nextTheme.id)
    }

    const currentLabel = isAppThemeId(theme)
        ? APP_THEMES.find((t) => t.id === theme)?.name ?? "Theme"
        : "Theme"

    return (
        <Button
            variant="ghost"
            size="icon"
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${currentLabel})`}
            title={`Switch theme (${currentLabel})`}
        >
            <Palette className="h-[1.2rem] w-[1.2rem]" />
            <span className="sr-only">Switch theme</span>
        </Button>
    )
}
