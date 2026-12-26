import { screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { ValidSiteTypeEnum } from "src/graphql/types";
import { siteCategoriesMock } from "src/test/graphqlMocks";
import { renderForm } from "src/test/renderForm";
import { selectReactSelect } from "src/test/selectors";
import { describe, expect, it, vi } from "vitest";
import SiteForm from "../SiteForm";

const baseSite = {
  __typename: "Site" as const,
  id: "site-1",
  name: "Existing",
  category: null,
  description: "Existing desc",
  url: "https://existing.org",
  regex: "(https?://example\\.org/.*)",
  valid_types: [ValidSiteTypeEnum.SCENE],
  highlighted: true,
  created: "2024-01-01",
  updated: "2024-01-01",
  icon: "",
};

const selectType = (
  user: ReturnType<typeof renderForm>["user"],
  label: string,
) => selectReactSelect(user, label);

const render = (ui: ReactElement) =>
  renderForm(ui, { mocks: [siteCategoriesMock] });

describe("SiteForm", () => {
  describe("create", () => {
    it("submits with all fields filled", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm callback={callback} />);

      await user.type(screen.getByPlaceholderText("Name"), "My Site");
      await user.type(
        screen.getByPlaceholderText("Description"),
        "A description",
      );
      await user.type(
        screen.getByPlaceholderText("URL"),
        "https://example.org",
      );
      await user.type(
        screen.getByLabelText("Regular Expression"),
        "(https?://example\\.org/.*)",
      );
      await user.type(
        screen.getByLabelText("Test URL"),
        "https://example.org/test",
      );
      await selectType(user, "Scene");

      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback).toHaveBeenCalledWith({
        name: "My Site",
        description: "A description",
        url: "https://example.org",
        regex: "(https?://example\\.org/.*)",
        valid_types: [ValidSiteTypeEnum.SCENE],
        category_id: null,
        highlighted: true,
      });
    });

    it("requires at least one site type", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm callback={callback} />);
      await user.type(screen.getByPlaceholderText("Name"), "X");
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(
        await screen.findByText("At least one site type is required"),
      ).toBeInTheDocument();
      expect(callback).not.toHaveBeenCalled();
    });
  });

  describe("edit", () => {
    it("changes name", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      const nameInput = screen.getByPlaceholderText("Name");
      await user.clear(nameInput);
      await user.type(nameInput, "Renamed");
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Renamed" }),
      );
    });

    it("changes description", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      const desc = screen.getByPlaceholderText("Description");
      await user.clear(desc);
      await user.type(desc, "New desc");
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ description: "New desc" }),
      );
    });

    it("changes url", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      const url = screen.getByPlaceholderText("URL");
      await user.clear(url);
      await user.type(url, "https://changed.org");
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ url: "https://changed.org" }),
      );
    });

    it("changes regex", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      const regex = screen.getByLabelText("Regular Expression");
      await user.clear(regex);
      await user.type(regex, "https://(?:www\\.)?example\\.org/");
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ regex: "https://(?:www\\.)?example\\.org/" }),
      );
    });

    it("disables highlighting", async () => {
      const callback = vi.fn();
      const { user } = renderForm(
        <SiteForm site={baseSite} callback={callback} />,
      );
      const toggle = screen.getByLabelText("Highlight links");
      expect(toggle).toBeChecked();
      await user.click(toggle);
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ highlighted: false }),
      );
    });

    it("adds a site type", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      await selectType(user, "Performer");
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          valid_types: expect.arrayContaining([
            ValidSiteTypeEnum.SCENE,
            ValidSiteTypeEnum.PERFORMER,
          ]),
        }),
      );
    });
  });

  describe("validation", () => {
    it("blocks invalid syntax and allows removing a pattern", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      const regex = screen.getByLabelText("Regular Expression");
      const save = screen.getByRole("button", { name: "Save" });
      await user.type(regex, "(");
      expect(
        screen.getByText(/valid JavaScript regular expression/),
      ).toBeInTheDocument();
      expect(save).toBeDisabled();
      await user.clear(regex);
      expect(screen.queryByLabelText("Test URL")).not.toBeInTheDocument();
      await user.click(save);
      await waitFor(() =>
        expect(callback).toHaveBeenCalledWith(
          expect.objectContaining({ regex: "" }),
        ),
      );
    });

    it("previews both passes and saves only the corrected rule", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      const regex = screen.getByLabelText("Regular Expression");
      const save = screen.getByRole("button", { name: "Save" });
      const pattern = "(https://example.org/(studio|performers)/.+)";
      await user.clear(regex);
      await user.paste(pattern);
      expect(save).toBeDisabled();
      const sample = screen.getByLabelText("Test URL");
      await user.type(sample, "https://elsewhere.org/foo");
      expect(screen.getByText(/does not match/)).toBeInTheDocument();
      expect(save).toBeDisabled();
      const url = "https://example.org/studio/123";
      await user.clear(sample);
      await user.paste(url);
      expect(screen.getByText(`${url}studio`)).toBeInTheDocument();
      expect(screen.getByText(`${url}studiostudio`)).toBeInTheDocument();
      expect(save).toBeDisabled();
      await user.click(save);
      expect(callback).not.toHaveBeenCalled();

      const fixed = pattern.replace("(studio", "(?:studio");
      await user.clear(regex);
      await user.paste(fixed);
      expect(screen.getByText(url)).toBeInTheDocument();
      expect(screen.queryByText(/Second pass/)).not.toBeInTheDocument();
      await user.click(save);
      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(callback.mock.calls[0][0].regex).toBe(fixed);
      expect(callback.mock.calls[0][0]).not.toHaveProperty("testURL");
    });

    it("resets the preview and restores the saved pattern", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm site={baseSite} callback={callback} />);
      const regex = screen.getByLabelText("Regular Expression");
      await user.type(
        screen.getByLabelText("Test URL"),
        "https://example.org/test",
      );
      await user.type(regex, "(");
      await user.click(screen.getByRole("button", { name: "Reset" }));
      expect(regex).toHaveValue(baseSite.regex);
      expect(screen.getByLabelText("Test URL")).toHaveValue("");
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(callback).toHaveBeenCalledWith(
          expect.objectContaining({ regex: baseSite.regex }),
        ),
      );
    });

    it("requires name", async () => {
      const callback = vi.fn();
      const { user } = render(<SiteForm callback={callback} />);
      await selectType(user, "Scene");
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(await screen.findByText("Name is required")).toBeInTheDocument();
      expect(callback).not.toHaveBeenCalled();
    });
  });
});
