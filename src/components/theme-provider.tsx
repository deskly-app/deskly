import { createContext, useContext, useEffect, useState } from "react"

export const APP_THEMES = [
    {
        id: "cobalt",
        name: "Cobalt Mint",
        description: "Default crisp slate and cobalt palette",
    },
    {
        id: "rose",
        name: "Rose Blush",
        description: "Warm blush surface with navy and rose accents",
    },
    {
        id: "terracotta",
        name: "Warm Terracotta",
        description: "Warm cream surface with terracotta and amber accents",
    },
    {
        id: "crimson",
        name: "Crimson Clean",
        description: "Crisp neutral surface with vivid crimson accents",
    },
    {
        id: "crimson-dark",
        name: "Crimson Dark",
        description: "Charcoal dark surface with vivid crimson accents",
    },
] as const

export type AppThemeId = (typeof APP_THEMES)[number]["id"]
export type LegacyTheme = "dark" | "light" | "system"
export type Theme = AppThemeId | LegacyTheme

export function isAppThemeId(value: string | null | undefined): value is AppThemeId {
    return APP_THEMES.some((t) => t.id === value)
}

type ThemeProviderProps = {
    children: React.ReactNode
    defaultTheme?: Theme
    storageKey?: string
}

type ThemeProviderState = {
    theme: Theme
    setTheme: (theme: Theme) => void
}

const initialState: ThemeProviderState = {
    theme: "cobalt",
    setTheme: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

export function ThemeProvider({
                                  children,
                                  defaultTheme = "cobalt",
                                  storageKey = "vite-ui-theme",
                                  ...props
                              }: ThemeProviderProps) {
    const [theme, setTheme] = useState<Theme>(() => {
        const stored = localStorage.getItem(storageKey)
        if (isAppThemeId(defaultTheme)) {
            return isAppThemeId(stored) ? stored : defaultTheme
        }
        return (stored as Theme) || defaultTheme
    })

    useEffect(() => {
        const root = window.document.documentElement

        root.classList.remove("light", "dark")

        if (theme === "system") {
            root.removeAttribute("data-theme")
            const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
                .matches
                ? "dark"
                : "light"

            root.classList.add(systemTheme)
            return
        }

        if (theme === "light" || theme === "dark") {
            root.removeAttribute("data-theme")
            root.classList.add(theme)
            return
        }

        root.setAttribute("data-theme", theme)
    }, [theme])

    const value = {
        theme,
        setTheme: (nextTheme: Theme) => {
            localStorage.setItem(storageKey, nextTheme)
            setTheme(nextTheme)
        },
    }

    return (
        <ThemeProviderContext.Provider {...props} value={value}>
            {children}
        </ThemeProviderContext.Provider>
    )
}

export const useTheme = () => {
    const context = useContext(ThemeProviderContext)

    if (context === undefined)
        throw new Error("useTheme must be used within a ThemeProvider")

    return context
}