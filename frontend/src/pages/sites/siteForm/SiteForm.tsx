import { yupResolver } from "@hookform/resolvers/yup";
import cx from "classnames";
import { capitalize } from "lodash-es";
import { type FC, useState } from "react";
import { Button, Form } from "react-bootstrap";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import {
  type SiteCreateInput,
  type SiteQuery,
  useSiteCategories,
  ValidSiteTypeEnum,
} from "src/graphql";
import { compileSiteRegex, hasCaptureGroups, previewURL } from "src/utils";
import * as yup from "yup";
import SiteFavicon from "./SiteFavicon";

type Site = NonNullable<SiteQuery["findSite"]>;

const validSites = Object.keys(ValidSiteTypeEnum);

const schema = yup.object({
  name: yup.string().required("Name is required"),
  description: yup.string().optional(),
  url: yup.string().optional(),
  regex: yup.string().optional(),
  testURL: yup.string().optional(),
  valid_types: yup
    .array(yup.string().oneOf(validSites).required())
    .min(1, "At least one site type is required")
    .ensure(),
  category_id: yup.number().nullable().optional(),
  highlighted: yup.boolean().default(true),
});

type SiteFormData = yup.Asserts<typeof schema>;

interface SiteProps {
  site?: Site;
  callback: (data: SiteCreateInput) => void;
}

const SiteForm: FC<SiteProps> = ({ site, callback }) => {
  const navigate = useNavigate();
  const { data: categoryData } = useSiteCategories();
  const {
    control,
    register,
    handleSubmit,
    getValues,
    watch,
    resetField,
    formState: { errors },
  } = useForm({
    defaultValues: { regex: site?.regex ?? "", testURL: "" },
    resolver: yupResolver(schema),
  });

  const [favicon, setFavicon] = useState<string | null>(null);

  const pattern = watch("regex");
  const testURL = watch("testURL")?.trim() ?? "";
  const regex = compileSiteRegex(pattern);
  const invalidPattern = !!pattern && !regex;
  const needsTest =
    !!regex && pattern !== site?.regex && hasCaptureGroups(regex);
  const preview = regex && testURL ? previewURL(regex, testURL) : undefined;
  const testError = preview?.error;
  const canSave = !invalidPattern && !testError && (!needsTest || !!testURL);

  const categories = (
    categoryData?.querySiteCategories.site_categories ?? []
  ).map((category) => ({
    value: category.id,
    label: category.name,
  }));

  const onSubmit = (data: SiteFormData) => {
    if (!canSave) return;
    const callbackData: SiteCreateInput = {
      name: data.name,
      description: data.description,
      url: data.url,
      regex: data.regex,
      valid_types: data.valid_types as ValidSiteTypeEnum[],
      category_id: data.category_id ?? null,
      highlighted: data.highlighted,
      favicon: favicon === null ? undefined : favicon,
    };
    callback(callbackData);
  };

  return (
    <Form
      className="SiteForm w-50"
      onSubmit={handleSubmit(onSubmit)}
      onReset={() => {
        resetField("regex");
        resetField("testURL");
      }}
    >
      <Form.Group controlId="name" className="mb-3">
        <Form.Label>Name</Form.Label>
        <Form.Control
          className={cx({ "is-invalid": errors.name })}
          placeholder="Name"
          defaultValue={site?.name ?? ""}
          {...register("name")}
        />
        <Form.Control.Feedback type="invalid">
          {errors?.name?.message}
        </Form.Control.Feedback>
      </Form.Group>

      <Form.Group controlId="description" className="mb-3">
        <Form.Label>Description</Form.Label>
        <Form.Control
          placeholder="Description"
          defaultValue={site?.description ?? ""}
          {...register("description")}
        />
      </Form.Group>

      <Form.Group controlId="url" className="mb-3">
        <Form.Label>URL</Form.Label>
        <Form.Control
          placeholder="URL"
          defaultValue={site?.url ?? ""}
          {...register("url")}
        />
        <Form.Text>URL of the site, if applicable.</Form.Text>
      </Form.Group>

      <Form.Group controlId="regex" className="mb-3">
        <Form.Label>Regular Expression</Form.Label>
        <Form.Control
          isInvalid={invalidPattern}
          aria-invalid={invalidPattern}
          defaultValue={site?.regex ?? ""}
          aria-describedby="regex-help regex-error"
          {...register("regex")}
        />
        {invalidPattern && (
          <Form.Control.Feedback type="invalid" id="regex-error">
            Enter a valid JavaScript regular expression.
          </Form.Control.Feedback>
        )}
        <Form.Text id="regex-help">
          Matches automatically select this site. Capture groups are joined to
          form the cleaned URL. Use <code>(?:...)</code> to group text without
          capturing it. With no captures, the URL stays unchanged.
          <br />
          For example, <code>^(https?://(?:www\.)?example\.org/[^?#]+)</code>{" "}
          removes the query and fragment.
        </Form.Text>
      </Form.Group>

      {pattern && (
        <Form.Group controlId="testURL" className="mb-3">
          <Form.Label>Test URL</Form.Label>
          <Form.Control
            placeholder="https://example.org/page?id=123"
            autoComplete="off"
            isInvalid={!!testError}
            aria-describedby="test-result"
            aria-required={needsTest}
            aria-invalid={!!testError}
            {...register("testURL")}
          />
          <div id="test-result" aria-live="polite" className="text-break">
            {testError && (
              <div className="invalid-feedback d-block">{testError}</div>
            )}
            {needsTest && !testURL && (
              <Form.Text>
                Test a matching URL before saving this cleaning rule.
              </Form.Text>
            )}
            {preview && !testError && preview.output === undefined && (
              <Form.Text>Site matched. The URL stays unchanged.</Form.Text>
            )}
            {preview?.output !== undefined && (
              <div>
                Cleaned URL <code>{preview.output || "(empty)"}</code>
              </div>
            )}
            {preview?.secondOutput !== undefined && (
              <div>
                Second pass <code>{preview.secondOutput || "(empty)"}</code>
              </div>
            )}
          </div>
        </Form.Group>
      )}

      <Form.Group className="mb-3">
        <Form.Label>Valid link targets</Form.Label>
        <Controller
          control={control}
          name="valid_types"
          defaultValue={(site?.valid_types ?? []) as string[]}
          render={({ field: { onChange } }) => (
            <Select
              classNamePrefix="react-select"
              className={cx({ "is-invalid": errors.valid_types })}
              defaultValue={(site?.valid_types ?? []).map((s) => ({
                value: s as string,
                label: capitalize(s),
              }))}
              isMulti
              onChange={(values) => onChange(values.map((v) => v.value))}
              options={validSites.map((s) => ({
                value: s,
                label: capitalize(s),
              }))}
              placeholder="Types this site can link to"
            />
          )}
        />
        <Form.Control.Feedback type="invalid">
          {/* Workaround for typing error in react-hook-form */}
          {(errors.valid_types as unknown as { message: string })?.message}
        </Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>Category</Form.Label>
        <Controller
          control={control}
          name="category_id"
          defaultValue={site?.category?.id ?? null}
          render={({ field: { onChange } }) => (
            <Select
              classNamePrefix="react-select"
              defaultValue={
                site?.category
                  ? { value: site.category.id, label: site.category.name }
                  : null
              }
              isClearable
              onChange={(option) => onChange(option?.value ?? null)}
              options={categories}
              placeholder="Category the site belongs to"
            />
          )}
        />
        <Form.Text>
          Optional category used to group links. Uncategorized sites are shown
          under &ldquo;Other&rdquo;.
        </Form.Text>
      </Form.Group>

      <Form.Group controlId="highlighted" className="mb-3">
        <Form.Check
          type="switch"
          label="Highlight links"
          defaultChecked={site?.highlighted ?? true}
          {...register("highlighted")}
        />
        <Form.Text>
          Highlighted sites are shown as icons on performer, scene, and studio
          pages. Other sites only appear in the links section.
        </Form.Text>
      </Form.Group>

      <SiteFavicon
        currentIcon={site?.icon}
        getUrl={() => getValues("url") ?? ""}
        value={favicon}
        onChange={setFavicon}
      />

      <Form.Group className="d-flex mb-3">
        <Button type="submit" className="col-2" disabled={!canSave}>
          Save
        </Button>
        <Button type="reset" className="ms-auto me-2">
          Reset
        </Button>
        <Button variant="danger" onClick={() => navigate(-1)}>
          Cancel
        </Button>
      </Form.Group>
    </Form>
  );
};

export default SiteForm;
