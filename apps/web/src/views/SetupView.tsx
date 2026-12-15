import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Button, FieldError, Form, Input, Label, Text, TextField } from 'react-aria-components';
import { Link } from 'react-router';
import { ApiRequestError, runSetup, type SetupInput, type SetupResult } from '../api.ts';

/** Text shown for each API error code the setup form can get. */
const ERROR_TEXT: Readonly<Record<string, string>> = {
  already_set_up: 'Larder is already set up on this server.',
  invalid_request: 'The server refused these details. Check each field and try again.',
  network: 'The Larder server cannot be reached. Check your connection and try again.',
};

/**
 * Checks the setup fields with the same rules as the server.
 * @param input The values as typed.
 * @returns An error message per field that needs fixing; empty when all are valid.
 */
function checkSetup(input: SetupInput): Partial<Record<keyof SetupInput, string>> {
  const errors: Partial<Record<keyof SetupInput, string>> = {};
  if (input.username.length < 3 || input.username.length > 32) {
    errors.username = 'Enter a username of 3 to 32 characters.';
  } else if (!/^[A-Za-z0-9._-]+$/u.test(input.username)) {
    errors.username = 'Use only letters, digits, dots, hyphens and underscores in the username.';
  }
  if (input.password.length < 10) errors.password = 'Enter a password of at least 10 characters.';
  if (input.householdName === '') errors.householdName = 'Enter a name for the household.';
  return errors;
}

/**
 * First-run setup (AC-07): creates the administrator account and the first household, which
 * starts with Pantry, Fridge and Freezer. Fields are checked when the form is sent, so no error
 * message moves the button while it is being pressed. After setup, focus moves to the welcome
 * heading so screen readers announce the result.
 * @returns The setup form, or the welcome message after setup.
 */
export function SetupView() {
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SetupInput, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SetupResult | null>(null);
  const welcome = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (result) welcome.current?.focus();
  }, [result]);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (name: string) => {
      const value = data.get(name);
      return typeof value === 'string' ? value : '';
    };
    const input = {
      username: field('username'),
      password: field('password'),
      householdName: field('householdName').trim(),
    };

    const errors = checkSetup(input);
    setFieldErrors(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid !== undefined) {
      setError(null);
      // Each field's message is its description, so focusing it reads the message.
      const element = form.elements.namedItem(firstInvalid);
      if (element instanceof HTMLInputElement) element.focus();
      return;
    }

    setPending(true);
    setError(null);
    try {
      setResult(await runSetup(input));
    } catch (failure) {
      const code = failure instanceof ApiRequestError ? failure.code : 'unknown';
      setError(ERROR_TEXT[code] ?? 'Setup failed on the server. Try again.');
    } finally {
      setPending(false);
    }
  }

  if (result) {
    return (
      <>
        <h1 ref={welcome} tabIndex={-1}>
          Welcome to {result.household.name}
        </h1>
        <p>
          Larder is set up. You are signed in as {result.account.username}, the owner of this
          household, with the locations Pantry, Fridge and Freezer.
        </p>
        <p>
          <Link to="/">Continue</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1>Set up Larder</h1>
      <p>Create the administrator account and your first household.</p>
      <Form
        className="form"
        validationBehavior="aria"
        validationErrors={fieldErrors}
        onSubmit={(event) => void submit(event)}
      >
        <TextField name="username" isRequired autoComplete="username">
          <Label>Username</Label>
          <Input />
          <FieldError />
        </TextField>
        <TextField name="password" type="password" isRequired autoComplete="new-password">
          <Label>Password</Label>
          <Input />
          <Text slot="description">At least 10 characters.</Text>
          <FieldError />
        </TextField>
        <TextField name="householdName" isRequired>
          <Label>Household name</Label>
          <Input />
          <FieldError />
        </TextField>
        <div role="alert" className="form-error">
          {error}
        </div>
        <Button type="submit">{pending ? 'Setting up' : 'Set up Larder'}</Button>
      </Form>
    </>
  );
}
