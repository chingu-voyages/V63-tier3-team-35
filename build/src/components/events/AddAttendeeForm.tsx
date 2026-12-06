"use client";

import React, { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button, buttonVariants } from '../ui/button'
import { Input } from '../ui/input'
import { Field, input, nativeControl, dangerText } from '@/components/events/EventFormFields'
import { currentDeviceUniqueId } from '@/lib/auth/ui'
import {
    ATTENDEE_ROLE_LABELS,
    PROMO_SOURCE_LABELS, createAttendee, type AttendeeState
} from '@/app/(workspace)/events/[id]/attendees/actions';

const AddAttendeeForm = ({ eventId }: { eventId: string }) => {
    const router = useRouter()
    const [organizationId, setOrganizationId] = useState<string>("")
    const [source, setSource] = useState<string>("")

    useEffect(() => {
        currentDeviceUniqueId().then(setOrganizationId)
    }, [])

    const [state, formAction, pending] = useActionState<AttendeeState, FormData>(
        createAttendee.bind(null, eventId, organizationId),
        {},
    )

    const values = state.values ?? {};
    const errors = state.fieldErrors ?? {};

    useEffect(() => {
        if (state.success) router.push(`/events/${eventId}`);
    }, [state.success, eventId, router]);

    return (
        <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-6">
            {state.message && (
                <p role="alert" className={`rounded-md border border-destructive/40 bg-[hsl(var(--vt-danger-surface))] px-3 py-2 text-xs font-medium sm:col-span-6 ${dangerText}`}>
                    {state.message}
                </p>
            )}

            <Field label="Full name" id="fullName" error={errors.firstName} className="sm:col-span-3">
                {(props) => (
                    <Input {...props} type="text" name="firstName" defaultValue={values.firstName} required className={input} />
                )}
            </Field>

            <Field id="email" label="Email" optional hint="Lets us recognize repeat attendees." error={errors.email} className="sm:col-span-3">
                {(props) => (
                    <Input {...props} type="email" name="email" defaultValue={values.email} required className={input} />
                )}
            </Field>
            <Field id="company" label="Company" optional className="sm:col-span-3">
                {(props) => (
                    <Input {...props} type="text" defaultValue={values.company} className={input} />
                )}
            </Field>
            <Field id="city" label="City" optional className="sm:col-span-3">
                {(props) => (
                    <Input {...props} type="text" defaultValue={values.city} className={input} />
                )}
            </Field>
            <Field id="attendeeRole" label="Role" optional className="sm:col-span-3">
                {(props) => (
                    <select
                        {...props}
                        key={values.attendeeRole}
                        defaultValue={values.attendeeRole ?? ""}
                        className={`${nativeControl} h-9`}
                    >
                        <option value="">Not specified</option>
                        {Object.entries(ATTENDEE_ROLE_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                )}
            </Field>
            <Field id="promoSourceCode" label="Heard about it via" optional className="sm:col-span-3">
                {(props) => (
                    <select
                        {...props}
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        className={`${nativeControl} h-9`}
                    >
                        <option value="">Unknown</option>
                        {Object.entries(PROMO_SOURCE_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                )}
            </Field>
            {source === "OTHER" && (
                <Field
                    id="promoSourceOther"
                    label="Where?"
                    error={errors.promoSourceOther}
                    className="sm:col-span-6"
                >
                    {(props) => (
                        <Input {...props} type="text" defaultValue={values.promoSourceOther} className={input} />
                    )}
                </Field>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5 sm:col-span-6">
                <Button
                    type="submit"
                    size="lg"
                    disabled={pending || !organizationId}
                    className="h-10 px-5 text-xs"
                >
                    {pending ? "Adding…" : "Add attendee"}
                </Button>
                <Link
                    href={`/events/${eventId}`}
                    className={buttonVariants({ variant: "outline", size: "lg", className: "h-10 px-5 text-xs" })}
                >
                    Cancel
                </Link>
            </div>
        </form>
    )
}

export default AddAttendeeForm
