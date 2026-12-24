<?php
// Runs inside the disposable dev container only (docker exec -i ... php).
// Creates the demo owner and prints a fresh personal access token.
declare(strict_types=1);

chdir('/var/www/html');
require '/var/www/html/vendor/autoload.php';
$app = require '/var/www/html/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$email = getenv('DEV_EMAIL');
$password = getenv('DEV_PASSWORD');
$user = FireflyIII\User::where('email', $email)->first();
if (null === $user) {
    $repository = app(FireflyIII\Repositories\User\UserRepositoryInterface::class);
    $user = $repository->store(['blocked' => false, 'blocked_code' => null, 'email' => $email, 'role' => 'owner']);
    $user->password = Illuminate\Support\Facades\Hash::make($password);
    $user->save();
    // Same event the native registration form fires: it creates the user group.
    event(new FireflyIII\Events\Security\System\NewUserRegistered(new FireflyIII\Notifications\Notifiables\OwnerNotifiable(), $user));
}
$clients = app(Laravel\Passport\ClientRepository::class);
try {
    $clients->personalAccessClient('users');
} catch (Throwable) {
    $clients->createPersonalAccessGrantClient('Dev stack', 'users');
}
echo "\nTOKEN:".$user->createToken('dev-stack')->accessToken."\n";
