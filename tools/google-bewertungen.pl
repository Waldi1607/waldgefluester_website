#!/usr/bin/perl
# Aktualisiert die Google-Bewertung auf der ganzen Website (HTML, src/, llms.txt).
# Aufruf im Hauptordner:  perl tools/google-bewertungen.pl 4,9 187 "Dezember 2026"
use strict; use warnings;
my ($stars, $count, $stand) = @ARGV;
die "Aufruf: perl tools/google-bewertungen.pl <Sterne 4,9> <Anzahl 187> <Stand \"Dezember 2026\">\n"
  unless defined $stand && $stars =~ /^[1-5],\d$/ && $count =~ /^\d+$/ && $stand =~ /^\S+ \d{4}$/;
(my $en = $stars) =~ tr/,/./;
my $sum = 0;
for my $f (split /\0/, `git ls-files -z -- "*.html" "src/*.njk" "src/*.html" llms.txt`) {
  next if $f =~ m{^(wp-content|wp-includes|panotour|search-console)/} or !-f $f;
  open my $h, '<:raw', $f or die "$f: $!"; my $c = do { local $/; <$h> }; close $h;
  my $alt = $c; my $n = 0;
  my $zahl = $f =~ m{(^|/)en/} ? $en : $stars;
  $n += $c =~ s/\d,\d(?= Sterne bei \d+ (?:Google-)?Rezensionen)/$stars/g;
  $n += $c =~ s/\d,\d(?= von 5 Sternen)/$stars/g;
  $n += $c =~ s/(\bbei )\d+(?= (?:Google-)?Rezensionen)/$1$count/g;
  $n += $c =~ s/(<strong>)\d,\d(?=[^<]{0,12}<\/strong>\s*<span>bei \d+ (?:Google-)?Rezensionen)/$1$stars/g;
  $n += $c =~ s/(Rezensionen \(Stand )\S+ \d{4}/$1$stand/g;
  $n += $c =~ s/(<span class="avia-no-number wg-google-sterne">)[\d.,]+/$1$zahl/g;
  next if $c eq $alt;
  open $h, '>:raw', $f or die "$f: $!"; print $h $c; close $h;
  print "geaendert: $f\n"; $sum++;
}
print "$sum Dateien geaendert ($stars Sterne, $count Rezensionen, Stand $stand)\n";
