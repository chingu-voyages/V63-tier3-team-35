"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Field,
  Section,
  input,
  nativeControl,
} from "@/components/events/EventFormFields";
import {
  ATTENDEE_ROLE_LABELS,
  GENDER_LABELS,
  MAX_AGE,
  MIN_AGE,
  PROMO_SOURCE_LABELS,
} from "@/app/(workspace)/events/[id]/attendees/actions";

type Props = {
  values: Record<string, string>;
  errors: Record<string, string>;
};

/**
 * The attendee inputs, shared by the add and edit forms so both show the
 * same labels, placeholders and errors. Render inside a 6-column grid.
 */
export function AttendeeFields({ values, errors }: Props) {
  // Controlled because the "Where?" field appears as soon as Other is chosen
  const [source, setSource] = useState(values.promoSourceCode ?? "");

  return (
    <>
      <Field
        id="fullName"
        label="Full name"
        error={errors.fullName}
        className="sm:col-span-3"
      >
        {(props) => (
          <Input
            {...props}
            type="text"
            required
            maxLength={120}
            autoComplete="off"
            defaultValue={values.fullName}
            placeholder="Ada Okafor"
            className={input}
          />
        )}
      </Field>
      <Field
        id="email"
        label="Email"
        hint="Lets us recognize repeat attendees."
        error={errors.email}
        className="sm:col-span-3"
      >
        {(props) => (
          <Input
            {...props}
            type="email"
            required
            autoComplete="off"
            defaultValue={values.email}
            placeholder="ada@example.com"
            className={input}
          />
        )}
      </Field>
      <Field
        id="company"
        label="Company"
        optional
        error={errors.company}
        className="sm:col-span-3"
      >
        {(props) => (
          <Input
            {...props}
            type="text"
            defaultValue={values.company}
            placeholder="Acme Tech Hub"
            className={input}
          />
        )}
      </Field>
      <Field
        id="attendeeRole"
        label="Role"
        optional
        error={errors.attendeeRole}
        className="sm:col-span-3"
      >
        {(props) => (
          <select
            {...props}
            key={values.attendeeRole}
            defaultValue={values.attendeeRole ?? ""}
            className={`${nativeControl} h-9`}
          >
            <option value="">Not specified</option>
            {Object.entries(ATTENDEE_ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        id="promoSourceCode"
        label="Heard about it via"
        optional
        error={errors.promoSourceCode}
        className="sm:col-span-3"
      >
        {(props) => (
          <select
            {...props}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className={`${nativeControl} h-9`}
          >
            <option value="">Unknown</option>
            {Object.entries(PROMO_SOURCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </Field>
      {source === "OTHER" && (
        <Field
          id="promoSourceOther"
          label="Where did they hear about it?"
          error={errors.promoSourceOther}
          className="sm:col-span-3"
        >
          {(props) => (
            <Input
              {...props}
              type="text"
              defaultValue={values.promoSourceOther}
              placeholder="A friend at the co-working space"
              className={input}
            />
          )}
        </Field>
      )}

      <div className="sm:col-span-6">
        <Section title="Demographics">
          <Field
            id="age"
            label="Age"
            optional
            error={errors.age}
            className="sm:col-span-2"
          >
            {(props) => (
              <Input
                {...props}
                type="number"
                inputMode="numeric"
                min={MIN_AGE}
                max={MAX_AGE}
                step={1}
                defaultValue={values.age}
                placeholder="29"
                className={input}
              />
            )}
          </Field>
          <Field
            id="gender"
            label="Gender"
            optional
            error={errors.gender}
            className="sm:col-span-2"
          >
            {(props) => (
              <select
                {...props}
                key={values.gender}
                defaultValue={values.gender ?? ""}
                className={`${nativeControl} h-9`}
              >
                <option value="">Not specified</option>
                {Object.entries(GENDER_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            id="city"
            label="Location"
            optional
            error={errors.city}
            className="sm:col-span-2"
          >
            {(props) => (
              <Input
                {...props}
                type="text"
                defaultValue={values.city}
                placeholder="Lagos"
                className={input}
              />
            )}
          </Field>
        </Section>
      </div>
    </>
  );
}
