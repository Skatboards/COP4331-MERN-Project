# Use case diagram

Who can do what in Sweeple. There are four kinds of user, and each can do everything the one before it can: a Player can do what a Guest can, an Admin what a Player can, and a Site admin what an Admin can. Email and GitHub/Google sign-in are outside services.

Mermaid has no UML use case diagram, so this is a flowchart drawn the UML way: actors as boxes, use cases as rounded shapes inside the system boundary, and a thick arrow labelled "is a" for generalization.

```mermaid
flowchart LR
    Guest["«actor»<br/>Guest"]
    Player["«actor»<br/>Player"]
    Admin["«actor»<br/>Admin"]
    SiteAdmin["«actor»<br/>Site admin"]

    Player ==>|is a| Guest
    Admin ==>|is a| Player
    SiteAdmin ==>|is a| Admin

    subgraph Sweeple
        direction TB
        PlayToday(["Play today's board"])
        PlayArchive(["Play an archive or random board"])
        Leaderboard(["View the leaderboard"])
        Search(["Search for players"])
        Register(["Create an account"])
        Reset(["Reset a forgotten password"])
        Login(["Log in"])
        OAuth(["Sign in with GitHub or Google"])
        SendEmail(["Send account email"])

        Save(["Save an attempt and resume it"])
        Stats(["View own stats and history"])
        Share(["Share a result"])
        Verify(["Verify email address"])

        ManageUsers(["Manage player accounts"])
        ManageAdmins(["Manage admins and roles"])
    end

    Email["«actor»<br/>Email service"]
    Provider["«actor»<br/>GitHub / Google"]

    Guest --- PlayToday
    Guest --- PlayArchive
    Guest --- Leaderboard
    Guest --- Search
    Guest --- Register
    Guest --- Reset
    Guest --- Login

    Player --- Save
    Player --- Stats
    Player --- Share
    Player --- Verify

    Admin --- ManageUsers
    SiteAdmin --- ManageAdmins

    Register -. "«include»" .-> SendEmail
    Reset -. "«include»" .-> SendEmail
    OAuth -. "«extend»" .-> Login

    SendEmail --- Email
    OAuth --- Provider
```

- **«include»**: creating an account or resetting a password always sends an email.
- **«extend»**: signing in with GitHub or Google is an optional way to log in.

## Use cases and where they live

| Use case | Actor | Route or page |
| --- | --- | --- |
| Play today's board | Guest | `/play`, `GET /api/boards/today`, `GET /api/boards/:seed/layout` |
| Play an archive or random board | Guest | `/archive`, `/random`, `GET /api/boards` |
| View the leaderboard | Guest | `GET /api/users/leaderboard` |
| Search for players | Guest | `GET /api/users/search` |
| Create an account | Guest | `POST /api/auth/register` |
| Reset a forgotten password | Guest | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` |
| Log in | Guest | `POST /api/auth/login` (returns a JWT) |
| Sign in with GitHub or Google | Guest | `GET /api/auth/:provider`, `GET /api/auth/:provider/callback` |
| Send account email | Email service | nodemailer over SMTP, logged instead when `SMTP_HOST` is unset |
| Save an attempt and resume it | Player | `POST /api/boards/:seed/attempts`, `GET`/`POST /api/boards/:seed/progress` |
| View own stats and history | Player | `GET /api/users/me`, `GET /api/users/me/attempts` |
| Share a result | Player | Share dialog: copy the text, or the phone's share sheet |
| Verify email address | Player | `GET`/`POST /api/auth/verify-email`, `POST /api/auth/resend-verification` |
| Manage player accounts | Admin | `/admin`, `GET`/`POST`/`PATCH`/`DELETE /api/admin/users`, `POST /api/admin/users/:id/password-reset` |
| Manage admins and roles | Site admin | `PATCH /api/admin/users/:id` (role) |

Rules behind the diagram:

- Everyone gets the same board each day and has one attempt at it. A guest can play, but only a signed-in player's attempt is saved.
- Admins manage regular users. Site admins also manage admins. Nobody can manage their own account.
- No route makes someone a site admin. Site admins come from `SITE_ADMIN_EMAILS` or `npm run set-role` (see [admin.md](admin.md)).
