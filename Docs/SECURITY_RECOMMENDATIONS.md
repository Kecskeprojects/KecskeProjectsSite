# Frontend Security Recommendations - Implementation Notes

## 1. Security Headers Implementation (CRITICAL)
**Status**: PARTIAL - A-E are on every backend response; the frontend's page gets none of them and no CSP yet (see Implementation)  
**Priority**: CRITICAL  
**Location**: Backend/Middleware/SecurityHeadersMiddleware.cs, Build/Deployment/Config-Production/frontend-web.config

### Overview
HTTP security headers against common web vulnerabilities. `SecurityHeadersMiddleware` adds A-E to every backend response (the API's JSON and the files). The page itself (`index.html` and the built scripts) comes from IIS with `frontend-web.config`, which sets no headers, only the rewrite rule for the SPA (checked 2026-11-30). So the page has none of A-E: B matters most there, because the page, with its buttons, is what another site would frame, and the API's JSON isn't worth framing. **Open:** add A-E and the CSP (F) to `frontend-web.config` (see Implementation).

### Headers to Implement & Explanation

#### A. **X-Content-Type-Options: nosniff**
- **What it does**: Prevents browsers from MIME-type sniffing (guessing file types)
- **Why it matters**: Stops attackers from serving malicious content disguised as safe files
- **Example attack prevented**: A `.txt` file containing malicious JavaScript being interpreted as a script

#### B. **X-Frame-Options: DENY**
- **What it does**: Prevents the page from being embedded in iframes on other domains
- **Why it matters**: Stops clickjacking attacks (tricking users into clicking hidden elements)
- **Alternative**: `SAMEORIGIN` if you need iframes on your own domain

#### C. **X-XSS-Protection: 0**
- **What it does**: Explicitly disables the legacy XSS filter of older browsers
- **Why `0` and not `1; mode=block`**: The filter is deprecated, and the filter itself could be abused to leak data from a page. OWASP recommends either omitting the header or setting it to `0`
- **Note**: Modern browsers ignore this header, CSP is the real protection against XSS

#### D. **Referrer-Policy: strict-origin-when-cross-origin**
- **What it does**: Controls what referrer information is sent when navigating to other sites
- **Why it matters**: Prevents leaking sensitive URL information
- **How it works**: 
  - Same-site requests: Full URL is sent
  - Cross-site requests: Only origin is sent (no path/query params)

#### E. **Permissions-Policy: geolocation=(), microphone=(), camera=()**
- **What it does**: Disables specific browser features that could be exploited
- **Why it matters**: Prevents malicious scripts from accessing sensitive hardware
- **Recommendation**: Add other dangerous features: `payment=(), usb=(), accelerometer=(), gyroscope=()`

#### F. **Content-Security-Policy (CSP)**
- **Status**: TODO - intentionally **not** set by the backend. The backend only returns JSON and files, a CSP only has an effect on the HTML document that loads the scripts. It belongs on the frontend, which IIS serves, so it should go into `Build/Deployment/Config-Production/frontend-web.config` (see Implementation below)
- **What it does**: Whitelist policy for what content can be loaded and executed
- **Why it matters**: Most powerful defense against XSS attacks
- **Current recommendation** (revised 2026-11-30: the backend's origin added for the API calls, videos and images, and the framing, plugin and `<base>` rules). `https://BACKEND-DOMAIN` stands for the backend's origin: `VITE_BACKEND_URL` without the `/api` path. The backend is on another origin than the page (that's why it has CORS), so `'self'` doesn't cover it:
  ```
  default-src 'self';
  script-src 'self' cdn.jsdelivr.net;
  style-src 'self' cdn.jsdelivr.net 'unsafe-inline';
  img-src 'self' data: https://BACKEND-DOMAIN;
  media-src https://BACKEND-DOMAIN;
  connect-src 'self' https://BACKEND-DOMAIN;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  frame-ancestors 'none'
  ```
- **Explanation of directives**:
  - `default-src 'self'` - Default: only allow same-origin resources
  - `script-src 'self' cdn.jsdelivr.net` - Allow scripts only from your domain and Bootstrap CDN. `index.html` has no inline script (checked 2026-11-30)
  - `style-src` - Allow CSS from your domain, CDN, and inline styles (needed for Bootstrap, and react-icons sets inline `style` attributes)
  - `img-src 'self' data: https://BACKEND-DOMAIN` - Images from your domain, data URLs, and files the file browser shows straight from the backend (`File/GetSingle`)
  - `media-src https://BACKEND-DOMAIN` - The videos `DirectoryTest` plays from the backend (`<video src>`). Without it `default-src 'self'` blocks them
  - `connect-src 'self' https://BACKEND-DOMAIN` - The API calls (axios). Without it every request is blocked
  - `font-src 'self'` - Fonts only from your domain
  - `object-src 'none'` and `base-uri 'self'` - No plugins, and no injected `<base>` tag changing where relative URLs point
  - `frame-ancestors 'none'` - No other site may frame the page: the CSP form of `X-Frame-Options: DENY`. It only works as a header, not in a `<meta>` tag; send both

### Implementation
Headers A-E are added to every backend response by `Backend/Middleware/SecurityHeadersMiddleware.cs`, registered in `Program.cs` as the first middleware (before `UseCors`):
```csharp
_ = app.UseMiddleware<SecurityHeadersMiddleware>();
```

The page still needs A-E and the CSP (F) in the frontend's IIS config, `frontend-web.config`, next to its rewrite rule. Replace `https://BACKEND-DOMAIN` with the backend's origin:
```xml
<system.webServer>
	<httpProtocol>
		<customHeaders>
			<add name="Content-Security-Policy" value="default-src 'self'; script-src 'self' cdn.jsdelivr.net; style-src 'self' cdn.jsdelivr.net 'unsafe-inline'; img-src 'self' data: https://BACKEND-DOMAIN; media-src https://BACKEND-DOMAIN; connect-src 'self' https://BACKEND-DOMAIN; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" />
			<add name="X-Content-Type-Options" value="nosniff" />
			<add name="X-Frame-Options" value="DENY" />
			<add name="X-XSS-Protection" value="0" />
			<add name="Referrer-Policy" value="strict-origin-when-cross-origin" />
			<add name="Permissions-Policy" value="geolocation=(), microphone=(), camera=(), payment=(), usb=(), accelerometer=(), gyroscope=()" />
		</customHeaders>
	</httpProtocol>
</system.webServer>
```
`npm run dev` doesn't use this file, so the development server stays without these headers.

### Testing CSP
- Check what the live page sends (on any machine; it lists the response headers, and shows any that IIS adds server-wide too):
  ```powershell
  (Invoke-WebRequest -Uri "https://www.kecske-projects.hu/" -Method Head -UseBasicParsing).Headers
  ```
- Use browser DevTools Console to see CSP violations
- Start with Report-Only mode: send the policy as `Content-Security-Policy-Report-Only` first, browse every page (log in, the file browser with a video, the Security page), and look for violations in the console
- Once confirmed working, switch to enforcement mode

---

## 2. CORS Configuration Restriction (HIGH)
**Status**: DONE  
**Priority**: HIGH  
**Location**: Backend/Program.cs (`ConfigureCors`)

### Previous Issue
```csharp
.AllowAnyHeader()
.AllowAnyMethod()
```
This was too permissive and increased attack surface.

### Implementation
```csharp
_ = app.UseCors(policy => ConfigureCors(policy, frontendDomains));

private static void ConfigureCors(CorsPolicyBuilder policy, string[] frontendDomains)
{
	_ = policy
	.WithOrigins(frontendDomains)
	.AllowCredentials()
	.WithMethods("GET", "POST", "PUT", "DELETE") // Only necessary HTTP methods
	.WithHeaders("Content-Type", "Authorization") // Only expected headers
	.WithExposedHeaders("Content-Disposition") // If returning files
	.SetPreflightMaxAge(TimeSpan.FromMinutes(10)); // Cache preflight for 10 minutes
}
```

### Notes
- Remove any methods your API doesn't use (e.g., if no `PATCH`, don't include it)
- `Content-Type` and `Authorization` headers are typically all that's needed
- Add only headers your API actually requires
- The `SetPreflightMaxAge` reduces redundant CORS preflight requests

---

## 3. Frontend Input Validation (HIGH)
**Status**: TODO - the rules first, together with Section 8  
**Priority**: HIGH  
**Location**: Frontend/src/components/input/InputBase.tsx, the window descriptions (Frontend/src/components/window/WindowDescriptions/)

### State (2026-11-30)
The forms are window descriptions rendered by `EditWindowBase`. Each field can have a `validation` callback whose message shows under it, and since 2026-11-27 it follows typing (the entered values are React state). No form uses one yet. The backend's own limits are in `Backend/Communication/Incoming/CredentialsData.cs` (user name 1-200 characters, password 6-100), and a form that breaks them gets the attribute's message back as the error. The frontend should match whatever limits the backend has.

### Areas to Validate
- **Email format**: Use regex or HTML5 pattern attribute
- **Password strength**: Min 12 chars, uppercase, lowercase, numbers, special chars
- **File uploads**: Check file size before upload (use `getFileSizeLimit()` throughout)
- **String length limits**: Username, file names, etc.

### Implementation Notes
- Use HTML5 `required`, `pattern`, `maxlength` attributes as first pass
- Add JavaScript validation for better UX (show errors before submit)
- Backend validation is also critical (never trust frontend alone)
- Consider adding a password strength meter component for UX feedback

### Files to Review
- Login form component
- Register form component
- File upload components
- Any other user input forms

---

## 4. CSRF Protection Implementation (RESEARCH NEEDED)
**Status**: CLOSED (2026-11-30) - `SameSite=Strict` is the protection, as recommended below; the double-submit pattern isn't planned  
**Priority**: HIGH  
**Location**: Backend API design / Frontend request handling

### Decision (2026-11-30)
The login cookie is `SameSite=Strict` in production (`Program.ConfigureCookieAuthentication`; the pipeline tests check it), so a browser never sends it with a request another site starts, which is what a CSRF attack needs. The page and the backend are on one site (subdomains of one domain count as the same site), otherwise the login itself wouldn't work under `Strict`. Development uses `SameSite=None`, so a local frontend on another port can log in; that only affects the developer's own browser. Reopen this if the backend ever has to accept requests from another site.

### Current Situation
Your application uses a REST API architecture with cookie-based authentication. CSRF protection for APIs is different from traditional form-based applications.

### Two Approaches for API CSRF Protection

#### Approach A: Double-Submit Cookie Pattern (Recommended for APIs)
This is the standard for modern REST APIs:
- Backend generates random CSRF token
- Frontend reads token from response header or dedicated endpoint
- Frontend includes token in custom header (e.g., `X-CSRF-Token`) for state-changing requests
- Backend middleware validates token matches cookie

**Pros**: Works well with APIs, no special attributes needed
**Cons**: Requires token generation and validation middleware

#### Approach B: Rely on SameSite Cookie (Already Implemented ✓)
Your current `SameSite=Strict` already provides strong protection:
- Cookies are never sent in cross-site requests
- CSRF attacks require cookies to be sent automatically
- With Strict mode, this is impossible

**Pros**: Zero additional code, already deployed
**Cons**: Older browsers don't support SameSite (rare in 2024)

### Current Status
Your architecture already has **Approach B** fully implemented:
```csharp
options.Cookie.SameSite = 
	environment == EnvironmentConstants.Production
		? SameSiteMode.Strict
		: SameSiteMode.None;
```

### Recommendation
**Either:**
1. Keep current SameSite=Strict protection (sufficient for most applications)
2. Implement double-submit cookie pattern for defense-in-depth (additional complexity)

**Do NOT use**: `[ValidateAntiForgery]` attribute - it's designed for form-based MVC apps, not REST APIs

### Implementation If Needed
If you want to add double-submit cookie protection later, see section on implementing a custom CSRF middleware pattern in your API. This would involve:
- CSRF token generation middleware
- Token validation middleware for POST/PUT/DELETE
- Frontend modification to read and send tokens

**Note**: This was deferred due to architectural complexity with ensuring it works properly with your API design. The current SameSite=Strict protection is sufficient and industry-standard for modern APIs.

---

## 5. CDN Dependency Security (MEDIUM)
**Status**: PARTIAL MITIGATION  
**Priority**: MEDIUM  
**Location**: Frontend/index.html

### What We Can Do Without Hosting Locally

#### A. Strengthen Subresource Integrity (Already Done ✓)
- Keep the `integrity` attributes on both Bootstrap CSS and JS
- Regularly verify the SRI hashes match the official Bootstrap releases
- When updating Bootstrap version, update SRI hashes from official source

#### B. Add CORS Attribute
```html
<link
  href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css"
  rel="stylesheet"
  integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB"
  crossorigin="anonymous"
/>
```
The `crossorigin="anonymous"` is already present ✓

#### C. Use Trusted CDN Provider
- jsdelivr.com is a highly reputable CDN
- Consider alternatives like cdnjs.cloudflare.com or unpkg.com
- All major CDNs have security protections in place

#### D. Implement CSP to Restrict Script Sources
- Planned in Section 1F, **not yet in effect** until the CSP is added to `frontend-web.config`
- CSP directive `script-src 'self' cdn.jsdelivr.net` explicitly allows only this CDN

### Limitations Without Hosting
- You cannot prevent a compromised CDN from serving malicious content
- SRI only verifies the file *currently* being served matches the hash
- Hosting locally would eliminate CDN dependency risk entirely

### Recommendation
Keep current approach. The risk is minimal with SRI + trusted CDN. Revisit if:
- Your risk profile changes (e.g., handling highly sensitive data)
- You have specific compliance requirements
- The CDN provider has a security incident

---

## 6. Rate Limiting & Brute Force Protection (MEDIUM)
**Status**: DONE on the backend, frontend part optional  
**Priority**: MEDIUM  
**Location**: Backend/Program.cs (`ConfigureRateLimiter`), Backend/Constants/RateLimitPolicies.cs, Backend/Controllers/AccountController.cs

### Frontend Implementation (Optional)

#### Client-Side Rate Limiting
```typescript
// In Login component
const [loginAttempts, setLoginAttempts] = useState(0);
const [cooldownSeconds, setCooldownSeconds] = useState(0);

const handleLogin = async (credentials: FormData) => {
  if (cooldownSeconds > 0) {
	LogTools.setErrorNotification(`Too many attempts. Try again in ${cooldownSeconds}s`);
	return;
  }

  try {
	const response = await AccountService.Login(credentials);
	setLoginAttempts(0); // Reset on success
	// Handle success
  } catch (error) {
	const newAttempts = loginAttempts + 1;
	setLoginAttempts(newAttempts);

	// Exponential backoff: 2^attempts * 1 second
	if (newAttempts >= 3) {
	  const backoffSeconds = Math.pow(2, newAttempts - 3);
	  setCooldownSeconds(backoffSeconds);

	  // Countdown timer
	  const timer = setInterval(() => {
		setCooldownSeconds(s => {
		  if (s <= 1) clearInterval(timer);
		  return Math.max(0, s - 1);
		});
	  }, 1000);
	}
  }
};
```

### Backend Implementation (Critical, Implemented)
Uses ASP.NET Core's built-in rate limiter (`Microsoft.AspNetCore.RateLimiting`), no custom middleware:
- **Policy**: `RateLimitPolicies.Authentication`, a fixed window of 5 requests per minute, tracked separately for each client IP address
- **Applied by default** to the whole `AccountController` with `[EnableRateLimiting(RateLimitPolicies.Authentication)]`, so Login, Register and ResetPassword are limited
- **Opted out** with `[DisableRateLimiting]` on actions that are called during normal use (GetLoggedInAccount runs on every page load) or need a login anyway (Logout, GetUsers, GenerateNewSecretKey)
- **Rejected requests** get `429 Too Many Requests`, a `Retry-After` header and the usual `GenericResponse` JSON body, so the frontend displays the error message
- **Pipeline order**: `app.UseRateLimiter()` must come after `app.UseCors(...)`, otherwise the 429 response has no CORS headers and the browser hides it from the frontend
- To limit another controller, add the attribute to it, or add a new policy in `ConfigureRateLimiter`

### Notes
- Frontend rate limiting is UX improvement only; backend enforcement is required
- The limiter counts every request, not only failed ones, and there are no growing delays. This is normal for login endpoints
- Counters are kept in memory and reset when the app restarts. That is fine for a single server; a database or cache (Redis) would only be needed with multiple servers
- Not implemented (possible later): account lockout after M failures, CAPTCHA after repeated failures, logging of rejected requests

---

## 7. Error Message Sanitization (HIGH)
**Status**: DONE (checked 2026-11-30) - the backend sends only messages written for the user, and the frontend shows every message as text  
**Priority**: HIGH  
**Location**: Frontend/src/tools/LogTools.ts, Frontend/src/services/BaseService.ts

### Frontend Side (checked 2026-11-30)
Nothing in `Frontend/src/` uses `innerHTML`, `dangerouslySetInnerHTML` or `insertAdjacentHTML`. The messages reach the screen through `Notification.tsx`, which renders them as JSX text, so React escapes them, and `LogTools`' fallback before that component renders is the browser's `alert`, which shows plain text. The regex sanitizer below isn't needed, and it would be the weaker defense anyway: escaping covers every case, a pattern list only the ones it names. Keep it that way: show server text as JSX text, never as HTML.

### Problem
Unsanitized error messages from backend could contain malicious content or be exploited via error-based XSS.

### Solution Without Extra Libraries
Use `textContent` instead of `innerHTML` - this treats content as plain text:

#### Current Approach (Potentially Unsafe)
```typescript
// If error message is displayed directly to DOM
element.innerHTML = errorMessage; // ❌ Vulnerable to XSS
```

#### Safe Approach
```typescript
// Use textContent instead
element.textContent = errorMessage; // ✅ Safe - treats as text only

// OR when displaying in React
<div>{errorMessage}</div>
// ✅ Safe - React automatically escapes content in JSX
```

#### Additional Validation
Create a simple sanitizer for known dangerous patterns:
```typescript
export function sanitizeErrorMessage(message: string): string {
  // Remove any script tags or event handlers
  return message
	.replace(/<script[^>]*>.*?<\/script>/gi, '')
	.replace(/on\w+\s*=/gi, '') // Remove onclick, onerror, etc.
	.substring(0, 500); // Limit message length
}
```

### Implementation Notes
- React JSX already escapes content by default (good!)
- Only use `innerHTML` if you trust the source and validate thoroughly
- Apply sanitization when displaying *any* user-controlled content
- Test with error messages containing: `<script>`, `<img onerror=`, quotes, etc.

### Code Location
- **BaseService.ts**: `ErrorHandling()` method - sanitize error response
- **LogTools.ts**: `setErrorNotification()` method - ensure safe display

### Backend Side (Done)
The backend no longer sends raw exception messages: `ErrorLoggingFilterAttribute` returns only the messages of `ApiException`s and `ServiceException`s, which are written for the user, and a generic message for any other exception.

---

## 8. Secure Password Policy Enforcement (HIGH)
**Status**: TODO - a decision first: the rules below (12+ characters, four kinds) or the current 6-100 characters  
**Priority**: HIGH  
**Location**: Backend/Communication/Incoming/CredentialsData.cs, the register page (not built yet)

### Where It Would Go (2026-11-30)
- **Backend:** the password's rules belong on `CredentialsData` (today `[Length(6, 100)]`), as validation attributes, a custom one for the kinds of characters. `[ApiController]` then rejects a bad password before the action runs, and `Program.InvalidModelStateResponse` sends the attribute's message as the error, which the frontend shows. `RegisterData` and `ResetPasswordData` both build on `CredentialsData`, so a new password at registration and at a reset is checked the same way. The `ValidatePassword` method below would do the same job in the controller, by hand.
- **Frontend:** the same rules as a `validation` callback on the password field of the register and reset password windows (Section 3), so the user sees them while typing.
- Existing passwords keep working: the rules apply when a password is set.

### Frontend Validation

#### Password Requirements
Create a password validator:
```typescript
export function validatePassword(password: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 12) errors.push("Password must be at least 12 characters");
  if (!/[A-Z]/.test(password)) errors.push("Must contain uppercase letter");
  if (!/[a-z]/.test(password)) errors.push("Must contain lowercase letter");
  if (!/\d/.test(password)) errors.push("Must contain number");
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errors.push("Must contain special character");

  return {
	isValid: errors.length === 0,
	errors
  };
}
```

#### React Component Implementation
```typescript
// In Register component
const [password, setPassword] = useState("");
const [passwordValidation, setPasswordValidation] = useState({ isValid: false, errors: [] });

const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const pwd = e.target.value;
  setPassword(pwd);
  setPasswordValidation(validatePassword(pwd));
};

return (
  <>
	<input 
	  type="password" 
	  value={password}
	  onChange={handlePasswordChange}
	/>
	{!passwordValidation.isValid && (
	  <div className="text-danger">
		{passwordValidation.errors.map((err, i) => (
		  <div key={i}>✗ {err}</div>
		))}
	  </div>
	)}
  </>
);
```

### Backend Validation (CRITICAL)
Never trust frontend validation alone:

```csharp
// In AccountController or validation service
private bool ValidatePassword(string password)
{
	const int MinLength = 12;
	const int MaxLength = 128;

	if (string.IsNullOrWhiteSpace(password)) return false;
	if (password.Length < MinLength || password.Length > MaxLength) return false;
	if (!password.Any(char.IsUpper)) return false;
	if (!password.Any(char.IsLower)) return false;
	if (!password.Any(char.IsDigit)) return false;
	if (!password.Any(ch => !char.IsLetterOrDigit(ch))) return false;

	return true;
}
```

### Optional Enhancements
- **Password strength meter**: Visual feedback (weak → fair → good → strong)
- **Common password check**: Reject passwords from "Top 10000 worst passwords" list
- **Breach database check**: Check against haveibeenpwned.com API (optional)

---

## 9. Session Expiration & Logout Handling (HIGH)
**Status**: DONE (2026-11-30) - 401 and 403 handling done; clearing the user context on a 401 needs no code (see below)  
**Priority**: HIGH  
**Location**: Frontend/src/services/BaseService.ts, Frontend/src/pages/Login.tsx, Backend/Program.cs

### Current Behavior
- **401** (not logged in) redirects to `/login?expired=true`, except for the login state check on page load and the login itself. The login page shows "Your session has expired. Please log in again." once and removes the flag from the URL with `replace`, so a refresh doesn't show it again; the URL flag is enough, `sessionStorage` is not needed
- **403** (logged in, no permission) shows the backend's error and keeps the user on the page (done 2026-11-15). The backend also returns 403 when a user opens a file category they have no access to
- Users who never logged in don't see the "expired" message: `LoginChecker` redirects them on the frontend before any API call
- ResetPassword gives 400 for a wrong key and 404 for an unknown name, not 401, so its future page needs no exclusion in `BaseService`

### Clearing the User Context on 401 (checked 2026-11-30)
Needs no code. The redirect is `window.location.replace`, a full page load, which starts the app again with no user in `UserContext` and asks the backend who is logged in. The `App.tsx` change once planned here could never run anyway: `BaseService` returns an error response instead of throwing, so `App`'s `catch` never sees a 401.

### Backend - Session Configuration
`Program.ConfigureCookieAuthentication`: `HttpOnly`, `Secure`, `SameSite=Strict` in production, a login lifetime of `AuthenticationConstants.LoginLifetime` (5 days), sliding (a request in the second half of it renews it for the whole time). Without "Remember me" the cookie ends when the browser closes; with it, it gets an `expires` date at the end of the lifetime. Logout deletes the browser's cookie; a copy of the cookie stays valid until it expires (a known limitation, decided against changing, in `improvement-notes.md`).

### Testing (automated since 2026-11-27)
- `Tests/Integration/Pipeline/AuthenticationTests`: the JSON 401 and 403, the cookie's settings, the sliding renewal and the end of an unused login, on a clock the test moves
- `Frontend/tests/services/BaseService.test.ts`: a 401 going to `/login?expired=true`, no redirect for the login state check or a failed login, a 403 showing the error and keeping the page
- `Frontend/tests/pages/Login.test.tsx`: the expired message shown once and the flag removed

---

## 10. CSP & Inline Styles (INFORMATIONAL)
**Status**: NO ACTION NEEDED  
**Priority**: LOW  
**Location**: CSP configuration (Section 1)

### Your Situation
Bootstrap CSS is sourced from CDN and contains inline styles. You cannot modify this without hosting Bootstrap locally.

**Note**: No CSP is in effect yet. This section applies once the CSP from Section 1F is added to `frontend-web.config`.

### Why `'unsafe-inline'` is Risky
- Allows any inline CSS or styles to execute
- Doesn't prevent malicious style injection attacks
- However, CSS alone cannot execute JavaScript

### Why It's Acceptable Here
- CSS can only affect presentation, not execute code
- CSP is primarily for script protection
- The real risk would be if you allowed `'unsafe-inline'` for scripts

### Planned CSP Setting
```
style-src 'self' cdn.jsdelivr.net 'unsafe-inline'
```
This is a reasonable compromise for Bootstrap. The `'unsafe-inline'` for styles is much less dangerous than for scripts.

### No Action Needed
Keep as-is. Bootstrap's inline styles don't present the same risk as inline JavaScript.

---

## 11. Centralized Security Middleware (OPTIONAL)
**Status**: DONE  
**Priority**: LOW  
**Location**: Backend/Middleware/SecurityHeadersMiddleware.cs

### Why Create It?
- Consolidates all security headers in one place
- Easier to audit and maintain
- Can be reused across projects
- Follows separation of concerns pattern

### Implementation
`Backend/Middleware/SecurityHeadersMiddleware.cs` adds the headers from Section 1 (A-E) to every response. It intentionally does not add a CSP, see Section 1F.

Registered in `Program.cs` as the first middleware, before `UseCors`:
```csharp
_ = app.UseMiddleware<SecurityHeadersMiddleware>();
```

### Benefits vs. Inline Version
| Aspect | Inline | Middleware Class |
|--------|--------|------------------|
| Readability | ❌ Clutters Program.cs | ✓ Clean, focused |
| Reusability | ❌ Copy-paste | ✓ Reusable class |
| Testability | ❌ Hard to unit test | ✓ Easy to unit test |
| Maintainability | ❌ Mixed concerns | ✓ Single responsibility |

---

## Summary of TODO Items

### CRITICAL - Do First
- [x] Section 1: Add security headers middleware (the backend's responses)
- [ ] Section 1: Add the headers A-E and the CSP (F) to `frontend-web.config`, so the page gets them too
- [x] Section 2: Restrict CORS to specific methods/headers  
- [x] Section 4: CSRF: closed 2026-11-30, `SameSite=Strict` is the protection
- [x] Section 7: Error messages: the backend sends only user-facing ones, and the frontend shows them as text (checked 2026-11-30)
- [x] Section 9: 401 handling and session expiration messaging
- [x] Section 9: 403 shows an error without logging out
- [x] Section 9: Clear user context on 401: the redirect's full page load does it (checked 2026-11-30)

### HIGH - Do Soon
- [ ] Section 3: Add frontend input validation (email, password, file size)
- [ ] Section 8: Decide the password rules, then enforce them in the backend (`CredentialsData`) and show them in the frontend
- [x] Section 6: Add rate limiting on login attempts (backend is critical)

### MEDIUM - Do When Convenient
- [ ] Section 5: The CSP part (D) comes with Section 1; otherwise keep SRI with the trusted CDN, as the section recommends
- [x] Section 11: (Optional) Extract security headers to middleware class

### COMPLETED ✓
- Security headers middleware on the backend's responses (Section 1 A-E, Section 11)
- CORS restricted to used methods and headers (Section 2)
- CSRF: `SameSite=Strict` login cookie (Section 4)
- Backend rate limiting on AccountController with built-in ASP.NET Core rate limiter (Section 6)
- Only user-facing error messages, shown as text (Section 7)
- 401 redirects to login with "session expired" message, 403 no longer logs out, a 401's full page load clears the user (Section 9)
- Upload file names can't escape the target folder (path traversal fix, 2026-11-15)
- Session configuration (HttpOnly, Secure, SameSite)
- Credentials handling (withCredentials in production)
- Debug logging (already disabled in prod)
- SRI implementation on Bootstrap resources
- Page title update

---

## Testing Checklist

Items marked "automated" are covered by the test suites (`Tests/Integration/Pipeline/`, `Frontend/tests/`), checked 2026-11-30.

- [x] Test each header is present on the backend's responses - automated (`ResponseTests.AnyRequest_GetsTheSecurityHeaders`)
- [ ] Test each header is present on the page, once added to `frontend-web.config` (the PowerShell check in Section 1, or DevTools → Network → Response Headers)
- [ ] Test CSP violations show in console (try inline script, should be blocked) - once the CSP is added to `frontend-web.config`
- [ ] Test password validation shows all requirements - once Sections 3 and 8 are done
- [x] Test 401 redirects to login with "expired" message - automated (`BaseService.test.ts`, `Login.test.tsx`)
- [x] Test 403 shows error without logout - automated (`AuthenticationTests`, `BaseService.test.ts`)
- [x] Test the 6th login attempt within a minute returns 429 with `Retry-After` and the message - automated (`RateLimitingTests`); the frontend shows it as any error
- [x] Test GetLoggedInAccount is not rate limited - automated (`RateLimitingTests.ActionThatOptsOut_ManyRequests_AreNeverRejected`); Logout opts out the same way (`[DisableRateLimiting]`)
- [x] Test error messages are shown as text, not HTML - Section 7
- [ ] Test CORS: a preflight asking for a header other than `Content-Type` or `Authorization` should fail
- [x] Test CORS: preflight OPTIONS requests succeed from your frontend domain - automated (`CorsTests`), and another origin gets no CORS headers

