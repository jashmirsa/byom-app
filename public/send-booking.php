<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');

function respond(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body);
    exit;
}

// Strips line breaks and control characters so user input cannot inject mail headers.
function clean_line($value): string
{
    $text = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $value);
    return trim((string) $text);
}

// Keeps line breaks for the message body, drops other control characters.
function clean_block($value, int $maxLength): string
{
    $text = preg_replace('/[^\P{Cc}\r\n\t]/u', '', (string) $value);
    return mb_substr(trim((string) $text), 0, $maxLength);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

$raw = file_get_contents('php://input');
$data = json_decode($raw ?: '', true);
if (!is_array($data)) {
    respond(400, ['ok' => false, 'error' => 'Invalid JSON body.']);
}

$recipientEmail = filter_var(clean_line($data['recipientEmail'] ?? ''), FILTER_VALIDATE_EMAIL);
$senderEmail = filter_var(clean_line($data['senderEmail'] ?? ''), FILTER_VALIDATE_EMAIL);
if ($recipientEmail === false || $senderEmail === false) {
    respond(422, ['ok' => false, 'error' => 'A valid recipient and sender email are required.']);
}

$artistName = clean_line($data['artistName'] ?? '');
$senderName = clean_line($data['senderName'] ?? '');
$senderPhone = clean_line($data['senderPhone'] ?? '');
$eventName = clean_line($data['eventName'] ?? '');
$venue = clean_line($data['venue'] ?? '');
$city = clean_line($data['city'] ?? '');
$eventDate = clean_line($data['eventDate'] ?? '');
$budget = clean_line($data['budget'] ?? '');
$message = clean_block($data['message'] ?? '', 5000);

$subject = mb_substr('New Booking Enquiry: ' . ($eventName !== '' ? $eventName : 'Untitled event') . ' — ' . ($senderName !== '' ? $senderName : 'Unknown sender'), 0, 200);
$encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';

// Configure the sending address with BYOM_FROM_EMAIL on the server. The app URL defaults to this host.
$fromEmail = filter_var(clean_line(getenv('BYOM_FROM_EMAIL') ?: ''), FILTER_VALIDATE_EMAIL);
if ($fromEmail === false) {
    respond(500, ['ok' => false, 'error' => 'Booking emails are not configured (BYOM_FROM_EMAIL).']);
}
$appUrl = rtrim(getenv('BYOM_APP_URL') ?: 'https://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'), '/');

$headers = [
    'From: B.Y.O.M Bookings <' . $fromEmail . '>',
    'Reply-To: ' . $senderEmail,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
];

$greeting = $artistName !== '' ? "Hi {$artistName}," : 'Hi,';
$body = implode("\r\n", [
    $greeting,
    '',
    'You have a new booking enquiry through your B.Y.O.M card.',
    '',
    'SENDER',
    'Name: ' . ($senderName !== '' ? $senderName : 'Not provided'),
    'Email: ' . $senderEmail,
    'Phone: ' . ($senderPhone !== '' ? $senderPhone : 'Not provided'),
    '',
    'EVENT',
    'Event name: ' . ($eventName !== '' ? $eventName : 'Not provided'),
    'Venue: ' . ($venue !== '' ? $venue : 'Not provided'),
    'City: ' . ($city !== '' ? $city : 'Not provided'),
    'Event date: ' . ($eventDate !== '' ? $eventDate : 'Not provided'),
    'Budget / offer: ' . ($budget !== '' ? $budget : 'Not provided'),
    '',
    'MESSAGE',
    $message !== '' ? $message : 'No message provided.',
    '',
    'Reply directly to this email to respond to the sender.',
    'View notifications: ' . $appUrl . '/notifications',
    '',
    '— B.Y.O.M Bookings',
]);

$sent = mail($recipientEmail, $encodedSubject, $body, implode("\r\n", $headers));
if (!$sent) {
    respond(500, ['ok' => false, 'error' => 'The email could not be sent.']);
}

respond(200, ['ok' => true]);
