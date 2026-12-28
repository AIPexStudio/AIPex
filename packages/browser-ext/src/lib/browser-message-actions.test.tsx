import { I18nContext } from "@aipexstudio/aipex-react/i18n/context";
import { createTranslationFunction } from "@aipexstudio/aipex-react/i18n/index";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { shareConversation } from "../services/share-conversation";
import { BrowserMessageActions } from "./browser-message-actions";

const message = {
  id: "reply",
  role: "assistant" as const,
  parts: [{ type: "text" as const, text: "Answer" }],
};

vi.mock("@aipexstudio/aipex-react/components/chatbot", () => ({
  useChatContext: () => ({ messages: [message] }),
  useConfigContext: () => ({ settings: { byokEnabled: false } }),
}));
vi.mock("../auth", () => ({ useAuth: () => ({ user: { id: "user" } }) }));
vi.mock("../services/share-conversation", () => ({
  shareConversation: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("public conversation links", () => {
  it.each([
    "en",
    "zh",
  ] as const)("requires explicit confirmation in %s before uploading", async (language) => {
    const t = createTranslationFunction(language);
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const create = vi.fn();
    vi.stubGlobal("chrome", { ...chrome, tabs: { ...chrome.tabs, create } });
    const url = "https://www.claudechrome.com/share/example";
    vi.mocked(shareConversation).mockResolvedValue({ url });
    render(
      <I18nContext.Provider value={{ language, t, changeLanguage: vi.fn() }}>
        <BrowserMessageActions message={message} />
      </I18nContext.Provider>,
    );
    const share = screen.getByRole("button", {
      name: t("common.shareConversation"),
    });
    fireEvent.click(share);
    expect(confirm).toHaveBeenCalledWith(
      expect.stringMatching(
        language === "zh"
          ? /任何获得链接的人.*工具的输入和输出/
          : /Anyone with the link.*tool inputs and outputs/,
      ),
    );
    expect(shareConversation).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();

    fireEvent.click(share);
    expect(shareConversation).toHaveBeenCalledExactlyOnceWith([message]);
    await waitFor(() => expect(create).toHaveBeenCalledWith({ url }));
  });
});
